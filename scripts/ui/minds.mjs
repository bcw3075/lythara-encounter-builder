/* The Monster Minds window (one scene's profiles) and the Minds Library window (0.24.0). Rhea's window samples of 2026-11-10 are the starting point:
   kinds on the left with any single monster's own profile under its kind; the lines on the right (minds.mjs LINES), Pronoun, Mind and Discipline
   as pick lists, the others her own words with suggestions; a tag per line saying where it comes from; a warning under a line that names a party member. */
import { esc } from "../journal.mjs";
import { ID, findCreatures } from "../builder.mjs";
import { CAPS, LAYER_WORDS, LIBRARY_LINES, LINES, LINE_LABEL, PICKS, SUGGEST, assemble, cleanLine, libraryChanges, lineWarnings, lineWords, peopleKey } from "../minds.mjs";
import { BAND_CAPS, FALL_BACK, NATURE, NATURE_LABEL, NATURE_PICKS, NATURE_SUGGEST, bandId, cleanPart, natureWords } from "../bands.mjs";
import { Held } from "./hold.mjs";
import { Placed, addStyle, verbs } from "./frame.mjs";
import { gridSquares } from "../place.mjs";
import { bandKeyOf, bandViews, joinBand, removeBand, setBand } from "../bandlib.mjs";
import { partyAnswer, partyEnsure, partyEntries, partyFor, partyLost, partyRelink, partySet, pronounOf, dropOwn, giveOwn, kindFacts, libraryEntries, libraryExport, libraryGet, libraryImport, libraryPut, libraryRemove, mindRows, partyPeople, rowActor, rowProfile, setLines } from "../library.mjs";
import { PARTY_CAPS, PARTY_HINT, PARTY_LABEL, PARTY_LINES, lineTag } from "../party.mjs";
import { formsOf, fromGender, pro } from "../pronoun.mjs";
import { modelOf, setModelPick, sceneOf, setStart, startOf } from "../fight.mjs";
import { STARTS, START_HINT, START_LABEL } from "../start.mjs";
import { MODELS, MODEL_WORDS, modelName } from "../route.mjs";

/** A line's date in this browser's own time, year first; "" for one that can't be read. */
const dayOf = at => { const d = new Date(at); return Number.isNaN(d.getTime()) ? "" : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const STYLE = `.leb-minds .window-content{padding:0}
.leb-minds .lm-body{flex:1;display:flex;min-height:0}.leb-minds .lm-side{width:15rem;flex:0 0 auto;overflow-y:auto;padding:.5rem;border-right:1px solid var(--leb-line)}
.leb-minds .lm-side .leb-sec{margin:.75rem .25rem .25rem;padding:0 .25rem .125rem}
.leb-minds .lm-it{display:flex;justify-content:space-between;gap:.375rem;padding:.3125rem .5rem;border-left:3px solid transparent;cursor:var(--cursor-pointer)}.leb-minds .lm-it:hover{background:var(--leb-tint)}
.leb-minds .lm-it.on{background:var(--leb-next);border-left-color:var(--color-warm-1);color:var(--color-text-emphatic)}.leb-minds .lm-it small,.leb-minds .lm-it .lm-sub{font-size:inherit;color:var(--color-form-hint)}.leb-minds .lm-it small{white-space:nowrap}.leb-minds .lm-it .lm-sub{display:block}.leb-minds .lm-it.on small,.leb-minds .lm-it.on .lm-sub{color:var(--color-text-primary)}.leb-minds .lm-it.sub{margin-left:1rem}.leb-minds .lm-later{color:var(--color-form-hint);padding:.3125rem .5rem}
.leb-minds .lm-main{flex:1;overflow-y:auto;padding:.75rem 1rem;min-width:0}.leb-minds .lm-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:0 .75rem;margin-bottom:.375rem}.leb-minds .lm-head b{font-size:var(--font-size-20);color:var(--color-text-emphatic)}.leb-minds .lm-head small{font-size:inherit;color:var(--color-form-hint)}
.leb-minds .lm-row{display:grid;grid-template-columns:9rem minmax(0,1fr) 10rem;gap:.75rem;align-items:start;padding:.5rem 0;border-top:1px solid var(--leb-line)}
.leb-minds .lm-row>label{font-weight:bold;padding-top:.375rem}.leb-minds .lm-row textarea{width:100%;min-height:2.75rem;resize:vertical;font-family:inherit}.leb-minds .lm-row textarea.lm-notes{min-height:5.25rem}
.leb-minds .lm-row select,.leb-minds .lm-row input[type=text]{width:100%}.leb-minds .lm-pick{display:grid;grid-template-columns:12rem minmax(0,1fr);gap:.375rem}
.leb-minds .lm-chips{margin-top:.25rem;display:flex;flex-wrap:wrap;gap:.25rem}.leb-minds .lm-chip,.leb-minds .lm-pp{padding:.0625rem .625rem;border:1px solid var(--leb-line);border-radius:1rem;cursor:var(--cursor-pointer)}.leb-minds .lm-chip:hover,.leb-minds .lm-pp:hover{border-color:var(--color-warm-1)}
.leb-minds .lm-pron{display:flex;flex-wrap:wrap;gap:.375rem;align-items:center}.leb-minds .lm-pp.on{border-color:var(--color-warm-1);background:var(--leb-next);color:var(--color-text-emphatic);font-weight:bold}.leb-minds .lm-pron input[type=text]{flex:1;min-width:9.5rem}
.leb-minds .lm-from{padding-top:.5rem}.leb-minds .lm-tag{font-style:normal;margin-right:.375rem;color:var(--color-form-hint)}.leb-minds .leb-sec+.lm-row{border-top:0}
.leb-minds .lm-spot{display:flex;gap:.375rem;align-items:center;flex-wrap:wrap}.leb-minds .lm-spot input[type=number]{width:4rem}.leb-minds .lm-spot button{width:auto;flex:0 0 auto}.leb-minds .lm-spot select{width:auto}.leb-minds .lm-mem{margin:0;padding-left:1.125rem}
.leb-minds .lm-from a{display:block;margin-top:.1875rem;text-decoration:underline}.leb-minds .lm-mod{display:flex;gap:.375rem;align-items:center;margin:.125rem 0}.leb-minds .lm-warn,.leb-minds .lm-lost{margin:.375rem 0 0;padding:.125rem 0 .125rem .625rem;border-left:3px solid var(--leb-warn)}
.leb-minds p.lm-note{margin-top:.75rem}.leb-minds .lm-msg{padding:.25rem 1rem;color:var(--color-text-emphatic)}
.leb-minds .lm-foot{flex:0 0 auto;display:flex;gap:.5rem;justify-content:flex-end;flex-wrap:wrap;padding:.5rem 1rem;border-top:1px solid var(--leb-line)}.leb-minds .lm-foot button{width:auto;flex:0 0 auto}.leb-minds .lm-foot .lm-left{margin-right:auto}.leb-minds .lm-unsaved{align-self:center;color:var(--leb-warn)}
.leb-minds table.lm-tbl,.leb-minds table.lm-ptbl{width:100%;margin:0;border:none;background:none;border-collapse:collapse;table-layout:fixed}.leb-minds .lm-tbl tr,.leb-minds .lm-ptbl tr{background:none}.leb-minds .lm-tbl td,.leb-minds .lm-tbl th,.leb-minds .lm-ptbl td{padding:.375rem .5rem;border-top:1px solid var(--leb-line);text-align:left;vertical-align:top;overflow-wrap:break-word}
.leb-minds .lm-tbl th{border-top:0;color:var(--color-form-hint);font-weight:bold}.leb-minds td.lm-cell{cursor:var(--cursor-pointer)}.leb-minds td.lm-cell:hover{background:var(--leb-tint)}.leb-minds .lm-same{color:var(--color-form-hint)}
.leb-minds .lm-tbl th a{margin-left:.375rem}.leb-minds .lm-tbl th a+a{margin-left:.875rem}.leb-minds .lm-chip::before{content:"+ ";color:var(--color-form-hint)}.leb-minds input.lm-search{width:100%;margin-bottom:.375rem}.leb-minds table.lm-ptbl{table-layout:auto}.leb-minds .lm-ptbl td.k{width:8rem;font-weight:bold}
.leb-minds .lm-ptag{font-style:normal;color:var(--color-form-hint);white-space:nowrap}.leb-minds .lm-ptag.few{color:var(--leb-warn)}
.leb-minds .lm-badge{color:var(--leb-warn);font-weight:bold;align-self:center}.leb-minds .lm-sugg{margin:.5rem 0;padding-left:.625rem;border-left:3px solid var(--color-warm-1)}.leb-minds .lm-sugg .leb-sec{margin-top:0}
.leb-minds .leb-sec+.lm-s{border-top:0}.leb-minds .lm-s{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:.25rem .75rem;border-top:1px solid var(--leb-line);padding-top:.375rem;margin-top:.375rem}.leb-minds .lm-s .lm-why{grid-column:1/-1;color:var(--color-form-hint)}.leb-minds .lm-s .lm-was{color:var(--color-form-hint);text-decoration:line-through}.leb-minds .lm-s .lm-ans{display:flex;gap:.5rem}.leb-minds .lm-s .lm-ans button:last-child{min-width:6.5rem}.leb-minds .lm-s button{width:auto;white-space:nowrap}.leb-minds td small{font-size:inherit}
.lm-dialog textarea{width:100%;min-height:4.5rem}.lm-dialog label.lm-line{display:block;margin:.25rem 0}`;
const ensureStyle = () => addStyle("leb-minds-style", STYLE);
const { ApplicationV2, DialogV2 } = foundry.applications.api;
/* where a value comes from, said in full (0.68.1): "From the kind Orc Brute, set by you" */
const FROM = { fight: "From this fight", own: "From its own profile", encounter: "From this encounter", kind: "From the kind", people: "From the people", nature: "From its written nature", statblock: "From the stat block", library: "From the kind of group", brief: "From the brief" };
const fromWords = (from, name = "", by = null) => `${FROM[from] ?? `From ${from}`}${name ? ` ${name}` : ""}${by === "gm" ? ", set by you" : by === "angel" ? ", set by Angel" : ""}`;
const NOTHING = "Nothing written yet";
const BACK = { kind: "its kind's", people: "its people's", nature: "its written nature's", statblock: "the stat block's", encounter: "this encounter's", own: "its own", fight: "this fight's" };
const refKey = ref => JSON.stringify(ref ?? null);
/* the line under the Pronoun row: how the pick reads, so she sees it before saving (it follows a click on a pill and her typing; 0.30.1 live test) */
const pronHint = (who, line) => { const f = line?.pick && cleanLine("pronoun", line) ? formsOf(line) : null; return `How cards, chat lines and the History write about ${who}${f ? `: “${pro("{they} {is|are} hurt", f)}”, “${pro("{their} turn", f)}”` : ""}.`; };
const partyTagHtml = l => { const t = lineTag(l); return t ? `<i class="lm-ptag ${t.tone}">${esc(t.words)}</i>` : ""; };
const warnHtml = (text, people, library = false) => { const w = lineWarnings(text, people), out = [];
  for (const n of w.names) out.push(library ? `“${esc(n)}” in this line is a party member's name. Library text is used in every encounter, so it should name nobody.` : `“${esc(n)}” in this line is a party member's name. A monster only gets a line like this while it perceives that creature. Reword it?`);
  if (w.stats) out.push("This reads like a number off a character sheet. A monster couldn't know it.");
  return out.map(x => `<div class="lm-warn">⚠ ${x}</div>`).join(""); };
/* DialogV2 takes a box's grey hint and its length limit off when it cleans the content (14.371, seen live 2026-12-23), so they are put back once it shows */
const boxes = (from, to) => { const t = document.createElement("template"); t.innerHTML = from; for (const b of t.content.querySelectorAll("textarea[name],input[name]")) for (const k of ["placeholder", "maxlength"]) if (b.hasAttribute(k)) to.querySelector(`[name="${b.name}"]`)?.setAttribute(k, b.getAttribute(k)); };
const input = (title, content, ok = "Save", width = 520) => DialogV2.input({ window: { title }, classes: ["leb-ui", "lm-dialog"], position: { width }, content, ok: { label: ok, class: "bright" }, rejectClose: false, render: (ev, d) => boxes(content, d?.element ?? d) });
let libraryApp = null;
export const openLibrary = (sel = null) => { if (!game.user.isGM) return null;   /* GM only (9-8): a player page never draws it, even from the console */
  libraryApp ??= new LibraryApp(); if (typeof sel === "string" && sel) { libraryApp.sel = sel; libraryApp.message = ""; } libraryApp.render(true); return libraryApp; };
export const redrawLibrary = () => { if (libraryApp?.rendered) libraryApp.render(); };

/* ---------- Monster Minds: one scene ---------- */
export class MindsApp extends Placed(Held(ApplicationV2)) {
  static PLACE = "leb-minds";   /* one remembered place for every map's window */
  static DEFAULT_OPTIONS = { id: "leb-minds", classes: ["leb-ui", "leb-minds"], window: { title: "Monster Minds", icon: "fa-solid fa-chess-knight", resizable: true }, position: { width: 940, height: 680, left: 610, top: 100 } };
  constructor(scene) { super({ id: `leb-minds-${scene.id}` }); this.scene = scene; this.sel = null;   /* one window per scene, each with its own id: a shared id let the second scene's window take the first's element, which then stayed "rendered" off screen (0.39.10) */
    this.draft = {}; this.bdraft = {}; this.message = ""; }
  get title() { return `Monster Minds: ${this.scene.name}`; }
  get dirty() { return Object.keys(this.draft).length > 0 || Object.keys(this.bdraft).length > 0; }
  /* the layer this view edits: a monster's own, or this encounter's for the kind */
  layerOf(ref) { return ref.token || Number.isInteger(ref.n) || this.row?.party ? "own" : "encounter"; }
  find(rows) { for (const r of rows) { if (refKey(r.ref) === this.sel) return { row: r, ref: r.ref }; for (const o of r.own) if (refKey(o.ref) === this.sel) return { row: r, ref: o.ref, own: o }; } return null; }
  async _renderHTML() {
    ensureStyle(); const scene = this.scene, rows = mindRows(scene), bands = this.bands = bandViews(scene), bandSel = typeof this.sel === "string" && this.sel.startsWith("band:") ? bands.find(v => `band:${v.band.key}` === this.sel) ?? null : null;
    if (!bandSel) this.bdraft = {};
    let at = bandSel ? null : this.find(rows);
    if (!at && !bandSel && rows.length) { this.sel = refKey(rows[0].ref); this.draft = {}; at = this.find(rows); }
    const built = rows.filter(r => Number.isInteger(r.ref.row)), loose = rows.filter(r => r.ref.kind), party = rows.filter(r => r.party);
    const item = r => `<div class="lm-it${refKey(r.ref) === this.sel ? " on" : ""}" data-sel="${esc(refKey(r.ref))}">${esc(r.name)} <small>${r.party ? (r.page ? pro("plays by {their} profile", (() => { try { return pronounOf(scene?.tokens.get(r.tokens?.[0]), null); } catch { return undefined; } })()) : r.owned ? "a player's" : pro("Angel plays {them}", (() => { try { return pronounOf(scene?.tokens.get(r.tokens?.[0]), null); } catch { return undefined; } })())) : `× ${r.count}`}</small></div>${r.own.map(o => `<div class="lm-it sub${refKey(o.ref) === this.sel ? " on" : ""}" data-sel="${esc(refKey(o.ref))}">${esc(o.name)} <small>own profile</small></div>`).join("")}`;
    const side = `${built.length ? `<h4 class="leb-sec">In this encounter</h4>${built.map(item).join("")}` : ""}${loose.length ? `<h4 class="leb-sec">${built.length ? "Not placed by the build" : "On this map"}</h4>${loose.map(item).join("")}` : ""}${party.length ? `<h4 class="leb-sec">With the party</h4>${party.map(item).join("")}` : ""}<h4 class="leb-sec">Bands</h4>${bands.map(v => `<div class="lm-it${`band:${v.band.key}` === this.sel ? " on" : ""}" data-sel="band:${esc(v.band.key)}">${esc(v.band.name)} <small>${v.members} in it</small></div>`).join("")}<div class="lm-it" data-action="newBand"><span><i class="fa-solid fa-plus"></i> New band…</span></div>`;
    if (bandSel) return this.bandHtml(bandSel, side);
    if (!at) return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main"><p>No monsters on this map yet. Build an encounter or put monsters on it, then open this again.</p></div></div><div class="lm-foot"><button type="button" class="lm-left" data-action="library"><i class="fa-solid fa-book-skull"></i> Minds Library…</button></div>`;
    const { row, ref } = at; this.row = row; this.ref = ref;
    /* a party member's page (0.45.0, F-9, 9-6): its profile lives in the Party section of the Minds Library, tied to the character; this view only says so */
    if (row.party && (row.page || row.learn)) return this.partyHtml(row, side);   /* a page tied to a character no longer in the party still opens (review 18) */
    const profile = this.profile = await rowProfile(scene, row, ref), layer = this.layer = this.layerOf(ref), people = partyPeople(scene);
    /* what a line falls back to when this layer's is taken away: for a monster's own profile only the stat block (its own is the whole profile) */
    const below = this.below = assemble(profile.layers.filter(l => l.from !== layer && (layer !== "own" || l.from === "statblock"))).lines, mine = this.mine = profile.layers.find(l => l.from === layer)?.lines ?? {};
    this.people = people; this.rowUuid = row.uuid ?? null;
    const single = layer === "own", entry = profile.kind ? libraryGet(profile.kind.key) : null, peopleName = entry?.people ? libraryGet(entry.people)?.name : null;
    const sheet = await rowActor(scene, row), sheetPronoun = sheet?.isOfType?.("character") ? formsOf(fromGender(sheet.system?.details?.gender?.value)).they : null;
    const lineRow = k => {
      const cur = profile.assembled.lines[k], d = this.draft[k], val = d !== undefined ? (d ?? below[k] ?? {}) : (cur ?? {}), text = val.text ?? "", blanked = d === undefined && !!mine[k]?.blank;
      /* the Pronoun line (0.30.1, the sample Rhea chose on 2026-11-13): pills, with her own words for "other…". A character's comes from its sheet. */
      if (k === "pronoun" && sheetPronoun) return `<div class="lm-row"><label>${esc(LINE_LABEL[k])}</label><div><b>${esc(sheetPronoun)}</b><p class="hint">Change it in the Gender box on the character sheet.</p></div><div class="hint lm-from">From the character sheet</div></div>`;
      const who = single || row.party || row.count === 1 ? "this creature" : "these creatures", hint = k !== "pronoun" ? "" : `<p class="hint" data-who="${who}">${esc(pronHint(who, val))}</p>`;
      const field = k === "pronoun"
        ? `<div class="lm-pron"><input type="hidden" name="pronoun.pick" value="${esc(val.pick ?? "")}">${Object.entries(PICKS[k]).map(([id, p]) => `<span class="lm-pp${val.pick === id ? " on" : ""}" data-pron="${id}" title="${esc(p.words)}">${esc(p.label)}</span>`).join("")}<input type="text" name="pronoun.text" maxlength="${CAPS.pronoun}" value="${esc(val.pick === "other" ? text : "")}" placeholder="xe / xem / xyr"${val.pick === "other" ? "" : " hidden"}></div>${hint}`
        : PICKS[k]
        ? `<div class="lm-pick"><select name="${k}.pick"><option value="">(not set)</option>${Object.entries(PICKS[k]).map(([id, p]) => `<option value="${id}"${val.pick === id ? " selected" : ""} title="${esc(p.words)}">${esc(p.label)}</option>`).join("")}</select><input type="text" name="${k}.text" maxlength="${CAPS.store}" value="${esc(text)}" placeholder="or your own words"></div>`
        : `<textarea name="${k}.text" class="${k === "notes" ? "lm-notes" : ""}" maxlength="${k === "notes" ? CAPS.storeNotes : CAPS.store}" placeholder="${blanked ? "left blank on purpose" : ""}">${esc(text)}</textarea>${(SUGGEST[k] ?? []).length ? `<div class="lm-chips">${SUGGEST[k].map(s => `<span class="lm-chip" data-chip="${k}">${esc(s)}</span>`).join("")}</div>` : ""}`;
      return `<div class="lm-row" data-line="${k}"><label>${esc(LINE_LABEL[k])}</label><div>${field}<div class="lm-warns">${warnHtml(text, people)}</div></div><div class="hint lm-from">${this.srcOf(k)}</div></div>`; };
    const head = single && !row.party ? `<b>${esc(at.own?.name ?? row.name)}</b><small>its own profile: it no longer follows ${esc(row.name)}'s</small>` : row.party ? `<b>${esc(row.name)}</b><small>with the party: only what you write here is used</small>` : `<b>${esc(row.name)}</b><small>${row.count} monster${row.count === 1 ? "" : "s"} follow${row.count === 1 ? "s" : ""} this profile${peopleName ? ` · people: ${esc(peopleName)}` : entry ? " · in the library" : ""}</small>`;
    const foot = `<button type="button" class="lm-left" data-action="library"><i class="fa-solid fa-book-skull"></i> Minds Library…</button>${single && !row.party ? `<button type="button" data-action="dropOwn">Follow its kind again</button>` : ""}${!single && row.tokens.length ? `<button type="button" data-action="giveOwn">Give one monster its own profile…</button>` : ""}${!single && profile.kind ? `<button type="button" data-action="toLibrary">Save to library…</button>` : ""}<span class="lm-unsaved">${this.dirty ? "Not saved yet" : ""}</span><button type="button" data-action="save" class="bright"><i class="fa-solid fa-floppy-disk"></i> ${single ? "Save its profile" : "Save for this encounter"}</button>`;
    const inBand = !single && !row.party ? (Number.isInteger(ref.row) ? scene.getFlag(ID, "brief")?.creatures?.[ref.row]?.band ?? "" : (() => { const ks = [...new Set(row.tokens.map(id => bandKeyOf(scene, scene.tokens.get(id))))]; return ks.length > 1 ? "?" : ks[0] ?? ""; })()) : null;
    const bandRow = inBand === null ? "" : `<div class="lm-row"><label>Band</label><div><select name="band" title="The group these monsters fight as part of. Its leader, nature and plan are on the band's own page, under Bands.">${inBand === "?" ? `<option value="?" selected>(only some of them: pick one to set all)</option>` : ""}<option value="">(no band)</option>${bands.map(v => `<option value="${esc(v.band.key)}"${v.band.key === bandId(inBand) ? " selected" : ""}>${esc(v.band.name)}</option>`).join("")}</select></div><div class="hint lm-from">${bands.length ? "Set here, and kept at once" : "No bands yet: make one with New band…"}</div></div>`;
    /* the Model row (0.31.0; Rhea's q-28-api and her sample of 2026-11-13): which model thinks for these monsters on the API route, per monster:
       by the rule (Opus for all but mindless ones, `route.mjs` modelFor) until she ticks or unticks it */
    const fight = game.combats.find(x => x.started && sceneOf(x)?.id === scene.id) ?? null, mtoks = (single ? [at.own?.token ?? ref.token] : row.tokens.filter(id => !row.own.some(o => o.token === id))).map(id => scene.tokens.get(id)).filter(Boolean);
    const ms = this.models = mtoks.map(t => ({ t, m: modelOf(t, fight) })), cap = w => w ? `${w[0].toUpperCase()}${w.slice(1)}.` : "";
    const modelRow = !ms.length ? "" : (() => { const same = ms.every(x => x.m.model === ms[0].m.model), mine = ms.some(x => x.m.by === "gm"), whys = [...new Set(ms.map(x => x.m.why))];
      /* a list of the three since 0.40.0 (F-4): the same setting as the Monster Turns window's Model column */
      const box = `<select class="lm-mod" data-model title="Which model thinks for ${ms.length === 1 ? "this monster" : "these monsters"} on the API route">${same ? "" : `<option value="" selected>(only some of them: pick one to set all)</option>`}${MODELS.map(k => `<option value="${k}"${same && ms[0].m.model === k ? " selected" : ""}>${MODEL_WORDS[k]}</option>`).join("")}</select>`;
      const why = !same ? ms.map(x => `${x.t.name}: ${modelName(x.m.model)}${x.m.why ? ` (${x.m.why})` : ""}.`).join(" ") : mine ? (ms[0].m.rule !== ms[0].m.model ? `The rule would pick ${modelName(ms[0].m.rule)}${whys[0] ? `: ${whys[0]}` : ""}.` : cap(whys[0])) : whys.length === 1 ? cap(whys[0]) : "";
      return `<div class="lm-row lm-modelrow"><label>Model</label><div>${box}${why ? `<p class="hint">${esc(why)}</p>` : ""}</div><div class="hint lm-from${mine ? " gm" : ""}">${mine ? `Set by you <a data-modelrule>Go back to the model rule</a>` : "By the model rule"}</div></div>`; })();
    /* the Starts row (0.41.0, F-3: "fully integrated with the monster minds"): how these monsters start; their packet says it all fight. Set before the
       fight; once it has started, the fight's own record is shown */
    this.startToks = row.party ? [] : mtoks.filter(t => t.actor?.isOfType?.("npc"));
    const startRow = !this.startToks.length ? "" : (() => { const sts = this.startToks.map(t => startOf(fight, t)), same = sts.every(x => x === sts[0]);
      const set = this.startToks.every(t => !!t.getFlag(ID, "start")) || !!fight, hint = !same ? this.startToks.map((t, k) => `${t.name}: ${START_LABEL[sts[k]]}.`).join(" ") : START_HINT[sts[0]];
      const box = fight ? `<b>${same ? START_LABEL[sts[0]] : "(not all the same)"}</b>` : `<select data-start title="How ${this.startToks.length === 1 ? "this monster starts" : "these monsters start"} the fight">${same ? "" : `<option value="" selected>(only some of them: pick one to set all)</option>`}${STARTS.map(k => `<option value="${k}"${same && sts[0] === k ? " selected" : ""}>${START_LABEL[k]}</option>`).join("")}</select>`;
      return `<div class="lm-row lm-startrow"><label>Starts</label><div>${box}<p class="hint">${esc(hint)}</p></div><div class="hint lm-from">${fight ? "As this fight began" : set ? "Set here, and kept at once" : "Read from the token"}</div></div>`; })();
    return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main"><div class="lm-head">${head}</div>${bandRow}${modelRow}${startRow}${LINES.map(lineRow).join("")}
      <p class="hint lm-note">The right side says where each line comes from. ${single ? "This profile is this monster's alone." : "Changing a line here changes it for this encounter only, until you choose Save to library."} <i class="fa-solid fa-circle-info" title="Tags show where each line comes from. Angel is told these lines at every plan; a line naming a party member is left out until the monster perceives them."></i></p></div></div>
      ${this.message ? `<div class="lm-msg">${esc(this.message)}</div>` : ""}<div class="lm-foot">${foot}</div>`;
  }
  partyHtml(row, side) {
    const tok = this.scene.tokens.get(row.tokens?.[0]), page = tok ? partyFor(tok.actor) : null, f = (() => { try { return pronounOf(tok, null); } catch { return undefined; } })();
    const lines = page ? PARTY_LINES.filter(k => page.lines[k]).map(k => `<div class="lm-row"><label>${esc(PARTY_LABEL[k])}</label><div>${esc(page.lines[k].text)}</div><div class="hint lm-from">${partyTagHtml(page.lines[k])}</div></div>`).join("") : "";
    const body = page ? `<p>${esc(pro("Angel plays {them} by {their} profile in the Party section of the Minds Library, where it is learned from how {they} {is|are} really played.", f))}${page.suggestions.length ? ` <b>${page.suggestions.length} suggestion${page.suggestions.length === 1 ? "" : "s"} waiting for you there.</b>` : ""}</p>${lines || `<p class="hint">Nothing written on ${esc(pro("{their}", f))} page yet.</p>`}`
      : `<p>${esc(pro("{They} {has|have} no page in the Party section of the Minds Library yet. Make one, and Angel plays {them} by it (and learns it from the fights you save).", f))}</p>`;
    return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main"><div class="lm-head"><b>${esc(row.name)}</b><small>with the party</small></div>${body}</div></div>${this.message ? `<div class="lm-msg">${esc(this.message)}</div>` : ""}
      <div class="lm-foot"><button type="button" class="lm-left" data-action="library"><i class="fa-solid fa-book-skull"></i> Minds Library…</button>${page ? `<button type="button" data-action="partyOpen" class="bright"><i class="fa-solid fa-user"></i> Open ${esc(pro("{their}", f))} page</button>` : `<button type="button" data-action="partyMake" class="bright"><i class="fa-solid fa-plus"></i> Make ${esc(pro("{their}", f))} page</button>`}</div>`;
  }
  _replaceHTML(html, content) { const top = content.querySelector(".lm-main")?.scrollTop ?? 0; content.innerHTML = html; const box = content.querySelector(".lm-main"); if (box) box.scrollTop = top; }
  /* a field's value goes into the draft at once, so a redraw loses nothing */
  take(k) {
    const root = this.element, text = root.querySelector(`[name="${k}.text"]`)?.value ?? "", pick = root.querySelector(`[name="${k}.pick"]`)?.value ?? "";
    /* "other…" picked and her words not yet a pronoun: nothing to keep yet, and never a blank that would hide the kind's own (0.30.1 review 9) */
    if (k === "pronoun" && pick === "other" && !cleanLine(k, { text, pick })) { delete this.draft[k]; return; }
    const now = cleanLine(k, { text, pick: pick || undefined }), cur = this.profile.assembled.lines[k], sameAs = l => !!l === !!now && (!now || ((l.pick ?? null) === (now.pick ?? null) && (l.text ?? "") === now.text));
    /* the same as what is saved is no change, even after typing something and typing it back: nothing she didn't change is ever written as hers */
    /* a line sent back to the layer below shows that layer's words: reading the field then must not turn them into this layer's own (seen live
       2026-11-11: "back to kind's" then Save wrote the kind's words into this encounter as the GM's) */
    if (this.draft[k] === null && sameAs(this.below?.[k])) return;
    if (sameAs(cur)) { delete this.draft[k]; return; }
    this.draft[k] = now ?? { blank: true };
  }
  /* where a line comes from, for its tag, and the way back */
  srcOf(k) {
    const layer = this.layer, cur = this.profile.assembled.lines[k], d = this.draft[k], mine = this.mine ?? {}, below = this.below ?? {}, fromMine = d !== undefined ? d !== null : !!mine[k] && !mine[k].blank, blanked = d === undefined && !!mine[k]?.blank;
    const src = d !== undefined ? "Changed here, not saved yet" : cur ? esc(fromWords(cur.from, cur.name, cur.from === "statblock" ? null : cur.by)) : blanked ? `Left blank on purpose in ${layer === "own" ? "its own profile" : esc(LAYER_WORDS[layer])}` : NOTHING;
    return `${src}${fromMine || blanked ? `<a data-revert="${k}">${below[k] ? `Go back to ${esc(BACK[below[k].from] ?? LAYER_WORDS[below[k].from])}` : "Clear this line"}</a>` : ""}`;
  }
  /* a field changed: the draft, that line's warning and tag, and the "not saved" mark follow, with no redraw (a redraw would swallow the click that
     comes next: on Save, on another kind, on a suggestion; 0.24.0 review 10) */
  touch(k) {
    this.take(k); const root = this.element, row = root.querySelector(`.lm-row[data-line="${k}"]`); if (!row) return;
    row.querySelector(".lm-warns").innerHTML = warnHtml(row.querySelector(`[name="${k}.text"]`)?.value ?? "", this.people);
    row.querySelector(".lm-from").innerHTML = this.srcOf(k); this.bindRevert(row);
    if (k === "pronoun") { const hint = row.querySelector(".hint[data-who]"); if (hint) hint.textContent = pronHint(hint.dataset.who, { pick: row.querySelector('[name="pronoun.pick"]')?.value, text: row.querySelector('[name="pronoun.text"]')?.value ?? "" }); }
    const mark = root.querySelector(".lm-unsaved"); if (mark) mark.textContent = this.dirty ? "Not saved yet" : "";
  }
  bindRevert(el) { el.querySelectorAll("[data-revert]").forEach(a => a.addEventListener("click", () => { this.draft[a.dataset.revert] = null; this.render(); })); }
  _onRender() {
    const root = this.element;
    root.querySelectorAll("[data-sel]").forEach(el => el.addEventListener("click", async () => { if (el.dataset.sel === this.sel) return;
      if (this.dirty && !await DialogV2.confirm({ window: { title: "Monster Minds" }, content: "<p>Leave without saving the lines you changed?</p>", ...verbs("Leave", "Stay"), rejectClose: false })) return;
      this.sel = el.dataset.sel; this.draft = {}; this.bdraft = {}; this.message = ""; this.render(); }));
    root.querySelectorAll("[data-action]").forEach(el => { if (el.dataset.bound) return; el.dataset.bound = "1"; el.addEventListener("click", ev => { ev.preventDefault(); this.act(el.dataset.action).catch(e => { ui.notifications.error(e.message); console.error(e); }); }); });
    if (root.querySelector(".lm-band")) return this.bindBand(root);
    root.querySelector('select[name="band"]')?.addEventListener("change", ev => { if (ev.target.value === "?") return; joinBand(this.scene, this.row.ref, ev.target.value).then(() => { this.message = ev.target.value ? "In that band now." : "In no band now."; this.render(); }).catch(e => { ui.notifications.error(e.message); this.render(); }); });
    /* the Model tick (0.31.0): what she ticks is kept only where it differs from the rule, so the rule still moves Opus to a new leader */
    root.querySelectorAll("select[data-model]").forEach(el => el.addEventListener("change", () => { if (!MODELS.includes(el.value)) return; this.setModel(el.value).catch(e => { ui.notifications.error(e.message); this.render(); }); }));
    root.querySelectorAll("select[data-start]").forEach(el => el.addEventListener("change", () => { if (!el.value) return; setStart(this.scene, (this.startToks ?? []).map(t => t.id), el.value).then(() => this.render()).catch(e => { ui.notifications.error(e.message); this.render(); }); }));
    root.querySelectorAll("[data-modelrule]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); this.setModel(null).catch(e => { ui.notifications.error(e.message); this.render(); }); }));
    root.querySelectorAll(".lm-row:not(.lm-modelrow) textarea,.lm-row:not(.lm-modelrow) input,.lm-row:not(.lm-modelrow) select:not([name=band])").forEach(el => { const k = el.name.split(".")[0]; for (const ev of ["input", "change"]) el.addEventListener(ev, () => this.touch(k)); });
    /* a pronoun pill: the pick goes into the hidden field, "other…" shows the box for her own words; no redraw (as for any field) */
    root.querySelectorAll("[data-pron]").forEach(el => el.addEventListener("click", () => { const box = el.closest(".lm-pron"), own = box.querySelector('[name="pronoun.text"]');
      box.querySelector('[name="pronoun.pick"]').value = el.dataset.pron; box.querySelectorAll(".lm-pp").forEach(x => x.classList.toggle("on", x === el)); own.hidden = el.dataset.pron !== "other"; if (!own.hidden) own.focus(); this.touch("pronoun"); }));
    root.querySelectorAll("[data-chip]").forEach(el => el.addEventListener("click", () => { const k = el.dataset.chip, box = root.querySelector(`[name="${k}.text"]`); if (!box) return; box.value = box.value.trim() ? `${box.value.trim().replace(/[.;]$/, "")}; ${el.textContent}` : el.textContent[0].toUpperCase() + el.textContent.slice(1); this.touch(k); }));
    this.bindRevert(root);
  }
  /* ---------- a band's page (0.26.0): who is in it, who leads, its nature and its plan ---------- */
  /* what a field shows: what was typed since the last save, else what is stored (or inherited) */
  bval(name, stored) { return name in this.bdraft ? this.bdraft[name] : stored; }
  bandHtml(v, side) {
    const b = v.band, people = this.people = partyPeople(this.scene), f = v.plan.fallBack ?? {}, own = b.plan.fallBack ?? {}, libs = libraryEntries().filter(e => e.type === "band").sort((x, y) => x.name.localeCompare(y.name));
    const toks = v.groups.flatMap(g => g.tokens), mark0 = by => esc(fromWords("encounter", "", by));
    const mark = b.leader ? JSON.stringify(b.leader.token ? { token: b.leader.token } : { row: b.leader.row, n: b.leader.n }) : "", leadVal = this.bval("leader", mark);
    const leaderRow = `<div class="lm-row"><label>Leader</label><div><select name="leader"><option value="">${v.leader?.guessed ? `(Angel's pick: ${esc(v.leader.name)})` : v.follows ? "(not marked)" : "(none: nobody in it follows a leader)"}</option>${toks.map(t => { const val = JSON.stringify(t.leaderRef); return `<option value="${esc(val)}"${val === leadVal ? " selected" : ""}>${esc(t.name)}</option>`; }).join("")}</select>${v.leaderGone ? `<div class="lm-warn">⚠ The monster marked as leader is no longer on this map. Its band is told its leader is gone.</div>` : ""}</div><div class="hint lm-from">${b.leader ? `${mark0(b.leader.by)}` : v.leader?.guessed ? "Angel's pick: the highest-level member that follows a leader and can speak" : "Nobody marked yet"}</div></div>`;
    /* the named second (0.28.0): first in line when "Next in line takes over" is the band's pick */
    const mark2 = b.second ? JSON.stringify(b.second.token ? { token: b.second.token } : { row: b.second.row, n: b.second.n }) : "", secVal = this.bval("second", mark2);
    const secondRow = v.follows ? `<div class="lm-row"><label>Second</label><div><select name="second"><option value="">(not named: the highest-level member left takes over)</option>${toks.filter(t => JSON.stringify(t.leaderRef) !== leadVal).map(t => { const val = JSON.stringify(t.leaderRef); return `<option value="${esc(val)}"${val === secVal ? " selected" : ""}>${esc(t.name)}</option>`; }).join("")}</select></div><div class="hint lm-from">${b.second ? `${mark0(b.second.by)}` : "Takes over first if the leader falls and the next in line takes over"}</div></div>` : "";
    const members = `<div class="lm-row"><label>In it</label><div>${v.groups.length ? `<ul class="lm-mem">${v.groups.map(g => { const ds = [...new Set(g.tokens.map(t => PICKS.discipline[t.discipline]?.label ?? t.discipline))]; return `<li>${esc(g.name)} × ${g.tokens.length || g.count}${ds.length ? ` <small>(${esc(ds.join(", "))})</small>` : ""}</li>`; }).join("")}</ul>` : "Nobody yet."}</div><div class="hint lm-from">A kind joins or leaves on its own page, under Band.</div></div>`;
    const libRow = `<div class="lm-row"><label>Starts from</label><div><select name="lib"><option value="">(no kind of group)</option>${libs.map(e => `<option value="${esc(e.key)}"${e.key === this.bval("lib", b.lib ?? "") ? " selected" : ""}>${esc(e.name)}</option>`).join("")}</select></div><div class="hint lm-from">A kind of group in the Minds Library fills what isn't written here</div></div>`;
    const natureRow = k => { const cur = v.nature[k], text = this.bval(`n.${k}.text`, cur?.text ?? ""), pick = this.bval(`n.${k}.pick`, cur?.pick ?? ""), picks = NATURE_PICKS[k];
      const field = picks ? `<div class="lm-pick"><select name="n.${k}.pick"><option value="">(not set)</option>${Object.entries(picks).map(([id, x]) => `<option value="${id}"${pick === id ? " selected" : ""} title="${esc(x.words)}">${esc(x.label)}</option>`).join("")}</select><input type="text" name="n.${k}.text" maxlength="${BAND_CAPS.line}" value="${esc(text)}" placeholder="or your own words"></div>`
        : `<textarea name="n.${k}.text" maxlength="${BAND_CAPS.line}">${esc(text)}</textarea><div class="lm-chips">${(NATURE_SUGGEST[k] ?? []).map(x => `<span class="lm-chip" data-bchip="n.${k}.text">${esc(x)}</span>`).join("")}</div>`;
      return `<div class="lm-row"><label>${esc(NATURE_LABEL[k])}</label><div>${field}<div class="lm-warns">${warnHtml(text, people)}</div></div><div class="hint lm-from">${cur ? esc(fromWords(cur.from, cur.name, cur.from === "brief" ? null : cur.by)) : NOTHING}</div></div>`; };
    const objective = this.bval("p.objective", b.plan.objective?.text ?? ""), when = this.bval("p.when", f.when?.text ?? ""), to = this.bval("p.to", own.to ?? ""), x = this.bval("p.x", own.at?.[0] ?? ""), y = this.bval("p.y", own.at?.[1] ?? "");
    const jobRow = (g, i) => { const j = b.plan.jobs.find(q => (g.ref.row != null && q.row === g.ref.row) || (g.ref.kind != null && q.kind === g.ref.kind)), text = this.bval(`p.job.${i}`, j?.text ?? "");
      return `<div class="lm-row"><label>${esc(g.name)}</label><div><input type="text" name="p.job.${i}" maxlength="${BAND_CAPS.job}" value="${esc(text)}" placeholder="its part in the plan"><div class="lm-warns">${warnHtml(text, people)}</div></div><div class="hint lm-from">${j ? `${mark0(j.by)}` : NOTHING}</div></div>`; };
    const plan = `<div class="lm-row"><label>Objective</label><div><textarea name="p.objective" maxlength="${BAND_CAPS.line}" placeholder="what the band is trying to do in this fight">${esc(objective)}</textarea><div class="lm-warns">${warnHtml(objective, people)}</div></div><div class="hint lm-from">${b.plan.objective ? `${mark0(b.plan.objective.by)}` : NOTHING}</div></div>
      ${v.groups.map(jobRow).join("")}
      <div class="lm-row"><label>Fall back</label><div><div class="lm-spot"><select name="p.to"><option value="">(not set)</option>${Object.entries(FALL_BACK).map(([id, label]) => `<option value="${id}"${to === id ? " selected" : ""}>${esc(label)}</option>`).join("")}</select>
        <span class="lm-xy"${to === "spot" ? "" : " hidden"}>square <input type="number" name="p.x" value="${esc(String(x))}" min="0" step="1"> , <input type="number" name="p.y" value="${esc(String(y))}" min="0" step="1"> <button type="button" data-action="pickSpot"><i class="fa-solid fa-crosshairs"></i> Pick on the map</button></span></div>
        <input type="text" name="p.when" maxlength="${BAND_CAPS.when}" value="${esc(when)}" placeholder="when: for example, when half are down" style="margin-top:6px"><div class="lm-warns">${warnHtml(when, people)}</div></div>
        <div class="hint lm-from">${own.to ? `${mark0(own.by)}` : NOTHING}${f.when ? `<br>When: ${f.when.by === "module" ? "from the brief" : `${mark0(f.when.by)}`}` : ""}</div></div>`;
    const foot = `<button type="button" class="lm-left" data-action="library"><i class="fa-solid fa-book-skull"></i> Minds Library…</button><button type="button" data-action="removeBand">Remove band…</button><button type="button" data-action="renameBand">Rename…</button><button type="button" data-action="bandToLibrary">Save nature to library…</button><span class="lm-unsaved">${this.dirty ? "Not saved yet" : ""}</span><button type="button" data-action="saveBand" class="bright"><i class="fa-solid fa-floppy-disk"></i> Save band</button>`;
    return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main lm-band"><div class="lm-head"><b>${esc(b.name)}</b><small>a band: ${v.members} monster${v.members === 1 ? "" : "s"} fight${v.members === 1 ? "s" : ""} as one group</small></div>
      ${members}${leaderRow}${secondRow}${libRow}<h3 class="leb-sec">Its nature</h3>${NATURE.map(natureRow).join("")}<h3 class="leb-sec">Its plan for this fight</h3>${plan}
      <p class="hint lm-note">How firmly the plan holds each member is that kind's own Discipline, on its page. <i class="fa-solid fa-circle-info" title="None is told nothing of the band, Pack only its way of fighting, how they stand toward each other and what they want, the rest all of it. A rally spot is where the band pulls back to and fights on; off the map means they leave. The band knows at once when its leader falls. A line naming a party member is left out until the monster perceives them."></i></p></div></div>
      ${this.message ? `<div class="lm-msg">${esc(this.message)}</div>` : ""}<div class="lm-foot">${foot}</div>`;
  }
  bindBand(root) {
    const note = el => { this.bdraft[el.name] = el.value; const w = el.closest(".lm-row")?.querySelector(".lm-warns"); if (w && el.type !== "number" && el.tagName !== "SELECT") w.innerHTML = warnHtml(el.value, this.people);
      if (el.name === "p.to") root.querySelector(".lm-xy")?.toggleAttribute("hidden", el.value !== "spot");
      const m = root.querySelector(".lm-unsaved"); if (m) m.textContent = "Not saved yet"; };
    root.querySelectorAll(".lm-band textarea,.lm-band input,.lm-band select").forEach(el => { for (const ev of ["input", "change"]) el.addEventListener(ev, () => note(el)); });
    root.querySelectorAll("[data-bchip]").forEach(el => el.addEventListener("click", () => { const box = root.querySelector(`[name="${el.dataset.bchip}"]`); if (!box) return; box.value = box.value.trim() ? `${box.value.trim().replace(/[.;]$/, "")}; ${el.textContent}` : el.textContent[0].toUpperCase() + el.textContent.slice(1); note(box); }));
  }
  /* what was typed, as `setBand` takes it: only what differs from what the page showed, so nothing she didn't change is written as hers */
  bandChange(v) {
    const b = v.band, d = this.bdraft, change = {}, has = n => n in d, differs = (n, shown) => has(n) && String(d[n] ?? "").trim() !== String(shown ?? "").trim();
    const mark = b.leader ? JSON.stringify(b.leader.token ? { token: b.leader.token } : { row: b.leader.row, n: b.leader.n }) : "";
    if (differs("leader", mark)) change.leader = d.leader ? JSON.parse(d.leader) : null;
    const mark2 = b.second ? JSON.stringify(b.second.token ? { token: b.second.token } : { row: b.second.row, n: b.second.n }) : "";
    if (differs("second", mark2)) change.second = d.second ? JSON.parse(d.second) : null;
    if (differs("lib", b.lib ?? "")) change.lib = d.lib || null;
    for (const k of NATURE) { const cur = v.nature[k], t = differs(`n.${k}.text`, cur?.text ?? ""), p = differs(`n.${k}.pick`, cur?.pick ?? ""); if (!t && !p) continue;
      const line = cleanPart({ text: has(`n.${k}.text`) ? d[`n.${k}.text`] : cur?.text ?? "", pick: (has(`n.${k}.pick`) ? d[`n.${k}.pick`] : cur?.pick) || undefined }, { picks: NATURE_PICKS[k] ?? null }); (change.nature ??= {})[k] = line ? { text: line.text, ...(line.pick ? { pick: line.pick } : {}) } : null; }
    const plan = {}, f = v.plan.fallBack ?? {}, own = b.plan.fallBack ?? {};
    if (differs("p.objective", b.plan.objective?.text ?? "")) plan.objective = String(d["p.objective"]).trim() || null;
    v.groups.forEach((g, i) => { const j = b.plan.jobs.find(q => (g.ref.row != null && q.row === g.ref.row) || (g.ref.kind != null && q.kind === g.ref.kind)); if (differs(`p.job.${i}`, j?.text ?? "")) (plan.jobs ??= []).push({ ...g.ref, text: String(d[`p.job.${i}`]).trim() }); });
    const fb = {}; if (differs("p.to", own.to ?? "") || differs("p.x", own.at?.[0] ?? "") || differs("p.y", own.at?.[1] ?? "")) { fb.to = (has("p.to") ? d["p.to"] : own.to) || null; const x = Number(has("p.x") ? d["p.x"] : own.at?.[0]), y = Number(has("p.y") ? d["p.y"] : own.at?.[1]); fb.at = fb.to === "spot" && String(has("p.x") ? d["p.x"] : own.at?.[0] ?? "") !== "" && Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null; }
    if (differs("p.when", f.when?.text ?? "")) fb.when = String(d["p.when"]).trim() || null;
    if (Object.keys(fb).length) plan.fallBack = fb; if (Object.keys(plan).length) change.plan = plan;
    return change;
  }
  /** Pick the rally spot: the window steps aside and the next left click on the map gives the square. A right-click or Escape cancels. */
  pickSpot() {
    if (!canvas.ready || canvas.scene?.id !== this.scene.id) return ui.notifications.warn("Open this map first: the square is picked on it."); this._endPick?.();
    const stage = canvas.stage; this.minimize(); ui.notifications.info("Click the rally spot on the map (right-click or Escape to cancel).");
    const end = () => { stage.off("pointerdown", on); document.removeEventListener("keydown", key, true); Hooks.off("canvasTearDown", torn); this._endPick = null; };
    const stop = () => { end(); if (this.rendered) this.maximize().then(() => this.render()); };
    const on = ev => { if (ev.button === 2) return stop(); if (ev.button !== 0) return; const p = ev.getLocalPosition(stage), dim = canvas.scene.dimensions;
      const x = Math.floor((p.x - dim.sceneX) / dim.size), y = Math.floor((p.y - dim.sceneY) / dim.size), [w, h] = gridSquares(dim);
      if (!(x >= 0 && y >= 0 && x < w && y < h)) { ui.notifications.warn("That's off the map: click a square on it."); return; }   /* as Pick on Monster Turns (0.67.2) */
      this.bdraft["p.to"] = "spot"; this.bdraft["p.x"] = String(x); this.bdraft["p.y"] = String(y); stop(); };
    const key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); stop(); } };
    const torn = () => { end(); if (this.rendered) this.maximize(); };   /* a new map ends the pick and brings the window back */
    stage.on("pointerdown", on); document.addEventListener("keydown", key, true); Hooks.on("canvasTearDown", torn); this._endPick = end;
  }
  async close(options) { this._endPick?.(); return super.close(options); }
  async actBand(a) {
    const scene = this.scene, v = bandViews(scene).find(x => `band:${x.band.key}` === this.sel) ?? null;
    if (a === "newBand") {
      if (this.dirty && !await DialogV2.confirm({ window: { title: "Monster Minds" }, content: "<p>Leave without saving the lines you changed?</p>", ...verbs("Leave", "Stay"), rejectClose: false })) return;
      const data = await input("New band", `<p>A band is a group of monsters that fight as one: it has a leader, a nature and a plan. Put kinds of monster into it from their own pages afterwards.</p><div class="form-group"><label>Name</label><input type="text" name="name" maxlength="${BAND_CAPS.name}" autofocus></div>`, "Create"); const name = data?.name?.trim(); if (!name) return;
      if (!bandId(name)) return ui.notifications.warn("A band's name needs a letter or a number in it."); if (bandViews(scene).some(x => x.band.key === bandId(name))) return ui.notifications.warn("This map already has a band of that name.");
      const r = await setBand(scene, name, { name }, { by: "gm" }); this.draft = {}; this.bdraft = {}; this.sel = `band:${r.band.key}`; this.message = `${r.band.name} made. Put monsters into it from their own pages (Band).`; return this.render(); }
    if (!v) return;
    if (a === "pickSpot") return this.pickSpot();
    if (a === "saveBand" || a === "bandToLibrary") { const change = this.bandChange(v);
      if (Object.keys(change).length) await setBand(scene, v.band.key, change, { by: "gm" }); else if (a === "saveBand") { this.bdraft = {}; this.message = "Nothing was changed."; return this.render(); }
      this.bdraft = {}; if (a === "saveBand") { this.message = "Saved."; return this.render(); } if (Object.keys(change).length) this.message = "Saved for this encounter."; }
    if (a === "renameBand") { const data = await input(`Rename: ${v.band.name}`, `<div class="form-group"><label>Name</label><input type="text" name="name" maxlength="${BAND_CAPS.name}" value="${esc(v.band.name)}"></div>`); if (!data?.name?.trim()) return;
      await setBand(scene, v.band.key, { name: data.name }, { by: "gm" }); this.message = "Renamed."; return this.render(); }
    if (a === "removeBand") { if (!await DialogV2.confirm({ window: { title: "Remove band" }, ...verbs("Remove it", "Keep it"), content: `<p>Remove <b>${esc(v.band.name)}</b> from this map? Its nature and plan here are thrown away; its ${v.members} monster${v.members === 1 ? "" : "s"} stay and belong to no band.</p>`, rejectClose: false })) return;
      await removeBand(scene, v.band.key); this.sel = null; this.bdraft = {}; this.message = `${v.band.name} removed.`; return this.render(); }
    if (a === "bandToLibrary") {
      const now = bandViews(scene).find(x => x.band.key === v.band.key), here = now.band.nature, entry = now.band.lib ? libraryGet(now.band.lib) : null, keys = NATURE.filter(k => here[k] && natureWords(k, here[k]) !== natureWords(k, entry?.nature?.[k]));
      if (!keys.length) { this.message = "Nothing written for this band's nature differs from the library."; return this.render(); }
      const people = partyPeople(scene), named = keys.filter(k => lineWarnings(here[k].text, people).names.length);
      const data = await input(`Save nature to library: ${now.band.name}`, `<p>These lines would go to a <b>kind of group</b> in the Minds Library, to start other bands from. The leader and the plan stay with this encounter. Untick any to keep here only.</p>
        <div class="form-group"><label>Kind of group</label><input type="text" name="name" maxlength="${CAPS.name}" value="${esc(entry?.name ?? now.band.name)}"></div>
        ${keys.map(k => `<label class="lm-line"><input type="checkbox" name="line_${k}" ${named.includes(k) ? "disabled" : "checked"}> <b>${esc(NATURE_LABEL[k])}:</b> ${entry?.nature?.[k] ? `<span class="hint">${esc(natureWords(k, entry.nature[k]))}</span> → ` : ""}${esc(natureWords(k, here[k]))}${named.includes(k) ? " <em>(names a party member: reword it first)</em>" : ""}</label>`).join("")}`, "Save to library"); if (!data?.name?.trim()) return this.render();
      const take = keys.filter(k => data[`line_${k}`]); if (!take.length) return this.render();
      const put = await libraryPut({ type: "band", ...(entry && entry.name === data.name.trim() ? { key: entry.key } : {}), name: data.name, nature: Object.fromEntries(take.map(k => [k, here[k]])) }, { by: "gm", keepBy: true });
      await setBand(scene, now.band.key, { lib: put.entry.key, nature: Object.fromEntries(take.map(k => [k, null])) }, { by: "gm" });   /* they come from the library now */
      this.message = `Saved ${take.length} line${take.length === 1 ? "" : "s"} to the library as ${put.entry.name}.`; return this.render(); }
  }
  /* the draft as `setLines` takes it: null takes this layer's line away; a line cleared over something below is blank on purpose */
  changes() { const out = {}; for (const [k, d] of Object.entries(this.draft)) out[k] = d === null ? null : d.blank ? (this.below[k] ? { blank: true } : null) : d; return out; }
  /** Her Model pick on every monster this page is for: "sonnet", "opus" or "fable" (kept only where the rule would pick another), or null (the rule again). */
  async setModel(want) {
    const ms = this.models ?? []; if (!ms.length) return;
    const rule = ms.filter(x => want === null || x.m.rule === want).map(x => x.t.id), pick = want === null ? [] : ms.filter(x => x.m.rule !== want).map(x => x.t.id);
    if (rule.length) await setModelPick(this.scene, rule, null);
    if (pick.length) await setModelPick(this.scene, pick, want);
    this.render();
  }
  async act(a) {
    const scene = this.scene, row = this.row, ref = this.ref;
    if (a === "library") return openLibrary();
    if (a === "partyOpen" || a === "partyMake") { const tok = scene.tokens.get(row.tokens?.[0]); if (!tok?.actor) return;
      if (a === "partyMake") await partyEnsure(tok.actor, { token: tok }); return openLibrary(partyFor(tok.actor)?.key ?? null); }
    if (["newBand", "saveBand", "renameBand", "removeBand", "bandToLibrary", "pickSpot"].includes(a)) return this.actBand(a);
    if (["save", "giveOwn", "toLibrary"].includes(a)) {
      for (const k of LINES) if (this.element.querySelector(`[name="${k}.text"]`)) this.take(k);   /* a field still being typed in counts */
      /* the build may have been made again while this window stood open with edits: its rows are then other rows, and nothing is saved onto them */
      const now = this.find(mindRows(scene)); if (!now || (now.row.uuid ?? null) !== this.rowUuid) { this.draft = {}; this.message = "This map's monsters changed while you were editing, so nothing was saved. Here is how they stand now."; return this.render(); }
    }
    if (a === "save") { if (!this.dirty) { this.message = "Nothing was changed."; return this.render(); } await setLines(scene, ref, this.changes(), { by: "gm" }); this.draft = {}; this.message = "Saved."; return this.render(); }
    if (a === "giveOwn") {
      const taken = new Set(row.own.map(o => o.token)), free = row.tokens.map(id => scene.tokens.get(id)).filter(t => t && !taken.has(t.id)); if (!free.length) return ui.notifications.info("Every monster of this kind here already has its own profile.");
      const data = await input("Give one monster its own profile", `<p>It starts as a copy of the profile it follows now and then stops following ${esc(row.name)}'s.</p><div class="form-group"><label>Which one</label><select name="tok">${free.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></div>`, "Give it its own"); if (!data?.tok) return;
      if (this.dirty) await setLines(scene, ref, this.changes(), { by: "gm" });
      const tok = scene.tokens.get(data.tok); await giveOwn(scene, tok); this.draft = {}; this.message = `${tok.name} has its own profile now.`;
      const rows = mindRows(scene), mine = rows.flatMap(r => r.own).find(o => o.token === tok.id); if (mine) this.sel = refKey(mine.ref); return this.render(); }
    if (a === "dropOwn") { const tok = ref.token ? scene.tokens.get(ref.token) : scene.tokens.contents.find(t => { const m = String(t.getFlag(ID, "key") ?? "").match(/^c(\d+)-(\d+)$/); return m && +m[1] === ref.row && +m[2] === ref.n && t.getFlag(ID, "built") === scene.getFlag(ID, "build")?.id; });
      if (!await DialogV2.confirm({ window: { title: "Follow its kind again" }, ...verbs("Throw it away", "Keep its own"), content: "<p>Its own profile is thrown away and it follows its kind's again.</p>", rejectClose: false })) return;
      if (tok) await dropOwn(scene, tok); else await setLines(scene, ref, Object.fromEntries(LINES.map(k => [k, null])), { by: "gm" });
      this.sel = refKey(row.ref); this.draft = {}; this.message = "It follows its kind again."; return this.render(); }
    if (a === "toLibrary") {
      if (this.dirty) { await setLines(scene, ref, this.changes(), { by: "gm" }); this.draft = {}; this.message = "Saved for this encounter."; }
      const profile = await rowProfile(scene, row, ref), kind = profile.kind, here = profile.layers.find(l => l.from === "encounter")?.lines ?? {}, entry = libraryGet(kind.key), list = libraryChanges(here, entry?.lines ?? {});
      if (!list.length) { this.message = "Nothing written for this encounter differs from the library (what it knows about its enemies is never kept there)."; return this.render(); }
      const peoples = libraryEntries().filter(e => e.type === "people"), named = list.filter(c => lineWarnings(here[c.key]?.text, partyPeople(scene)).names.length).map(c => c.key);
      const data = await input(`Save to library: ${kind.kindName}`, `<p>These lines would go to <b>${esc(entry?.name ?? kind.kindName)}</b> in the library and be used in every encounter. Untick any to keep for this encounter only.</p>
        ${list.map(c => `<label class="lm-line"><input type="checkbox" name="line_${c.key}" ${named.includes(c.key) ? "disabled" : "checked"}> <b>${esc(LINE_LABEL[c.key])}:</b> ${c.from ? `<span class="hint">${esc(c.from)}</span> → ` : ""}${esc(c.to)}${named.includes(c.key) ? " <em>(names a party member: reword it first)</em>" : ""}</label>`).join("")}
        ${entry ? "" : `<div class="form-group"><label>Its people or family</label><select name="people"><option value="">(none)</option>${peoples.map(p => `<option value="${esc(p.key)}">${esc(p.name)}</option>`).join("")}</select></div>`}`, "Save to library"); if (!data) return this.render();   /* the lines are saved here even so (0.67.2) */
      const keys = list.map(c => c.key).filter(k => data[`line_${k}`]); if (!keys.length) return this.render();
      await libraryPut({ type: "kind", key: kind.key, name: entry?.name ?? kind.kindName, ...(entry ? {} : { people: data.people || null }), lines: Object.fromEntries(keys.map(k => [k, here[k]])) }, { by: "gm", keepBy: true });   /* the lines move as they are: Angel's stay Angel's */
      await setLines(scene, ref, Object.fromEntries(keys.map(k => [k, null])), { by: "gm" });   /* they come from the library now */
      this.message = `Saved ${keys.length} line${keys.length === 1 ? "" : "s"} to the library.`; return this.render(); }
  }
}

/* ---------- the Minds Library ---------- */
const NO_PEOPLE = "(no people)", GROUPS = "(groups)", PARTY_NEW = "party-new:", PEOPLES = "(peoples)";
export class LibraryApp extends Placed(Held(ApplicationV2)) {
  static DEFAULT_OPTIONS = { id: "leb-minds-library", classes: ["leb-ui", "leb-minds"], window: { title: "Minds Library", icon: "fa-solid fa-book-skull", resizable: true }, position: { width: 980, height: 640, left: 646, top: 140 } };
  constructor() { super(); this.sel = null; this.search = ""; this.message = ""; }
  async _renderHTML() {
    ensureStyle(); const all = libraryEntries(), pages = partyEntries().sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "player" ? -1 : 1) || a.name.localeCompare(b.name));
    /* the Party section (0.45.0, F-9, 9-6): above the monster peoples, each party member with a page, then PF2e's party members who have none yet */
    const noPage = (game.actors.party?.members ?? []).filter(m => !pages.some(e => e.actorId === m.id));
    const partySide = `<h4 class="leb-sec">Party</h4>${pages.map(e => `<div class="lm-it${e.key === this.sel ? " on" : ""}" data-sel="${esc(e.key)}"><span>${esc(e.name)}<span class="lm-sub">${esc([e.what, e.kind === "player" ? "player" : "companion"].filter(Boolean).join(" · "))}${game.actors.get(e.actorId) ? "" : " · not tied to an actor here"}</span></span>${e.suggestions.length ? `<span class="lm-badge" title="suggestions waiting">${e.suggestions.length}</span>` : ""}</div>`).join("")}${noPage.map(m => `<div class="lm-it${PARTY_NEW + m.id === this.sel ? " on" : ""}" data-sel="${PARTY_NEW}${esc(m.id)}"><span>${esc(m.name)}<span class="lm-sub">no page yet</span></span></div>`).join("")}<div class="lm-it" data-action="addParty"><span><i class="fa-solid fa-plus"></i> Add a party member…</span></div>`;
    if (typeof this.sel === "string" && (this.sel.startsWith("party:") || this.sel.startsWith(PARTY_NEW))) return this.partyPage(partySide, pages);
    const peoples = all.filter(e => e.type === "people").sort((a, b) => a.name.localeCompare(b.name)), kinds = all.filter(e => e.type === "kind").sort((a, b) => a.name.localeCompare(b.name));
    const q = this.search.trim().toLowerCase(), hit = e => !q || e.name.toLowerCase().includes(q) || Object.values(e.lines).some(l => (l.text ?? "").toLowerCase().includes(q));
    const of = key => kinds.filter(k => (k.people ?? null) === key), orphans = kinds.filter(k => !k.people || !peoples.some(p => p.key === k.people));
    const groups = [...peoples.map(p => ({ key: p.key, name: p.name, people: p, kinds: of(p.key) })), ...(orphans.length ? [{ key: NO_PEOPLE, name: "Kinds with no people", people: null, kinds: orphans }] : [])].filter(g => !q || (g.people && hit(g.people)) || g.kinds.some(hit));
    const groupsAll = all.filter(e => e.type === "band").sort((a, b) => a.name.localeCompare(b.name));
    const hitGroup = e => e.name.toLowerCase().includes(q) || NATURE.some(k => e.nature?.[k] && natureWords(k, e.nature[k]).toLowerCase().includes(q));
    /* "Show the monster peoples" asks for this view even when it is empty (review 19), so it never falls through to the first party page */
    if (this.sel !== GROUPS && !groups.some(g => g.key === this.sel)) this.sel = groups[0]?.key ?? ((q ? groupsAll.some(hitGroup) : groupsAll.length) ? GROUPS : this.sel === PEOPLES || q ? PEOPLES : pages[0]?.key ?? null);   /* a search with no match stays here and says so (0.67.2) */
    if (this.sel?.startsWith?.("party:")) return this.partyPage(partySide, pages);
    const g = groups.find(x => x.key === this.sel) ?? null;
    const side = `<input type="search" class="lm-search" placeholder="Search…" value="${esc(this.search)}">${partySide}<h4 class="leb-sec">Monster peoples and families</h4>${groups.map(x => `<div class="lm-it${x.key === this.sel ? " on" : ""}" data-sel="${esc(x.key)}">${esc(x.name)} <small>${x.kinds.length} kind${x.kinds.length === 1 ? "" : "s"}</small></div>`).join("") || `<div class="lm-later">${q ? "Nothing matches." : "Nothing saved yet."}</div>`}<h4 class="leb-sec">Kinds of group</h4><div class="lm-it${this.sel === GROUPS ? " on" : ""}" data-sel="${GROUPS}">All kinds of group <small>${groupsAll.length}</small></div>`;
    let main = q && !g ? `<p>No monster people, kind or kind of group matches “${esc(this.search.trim())}”. Clear the search box to see everything again.</p>` : `<p>The library is empty. Save a kind from Monster Minds with <b>Save to library…</b>, or start with <b>New people…</b> below.</p>`;
    if (g) {
      const cols = [...(g.people ? [g.people] : []), ...g.kinds], cell = (e, k) => { const l = e.lines[k], base = e.type === "kind" && g.people ? g.people.lines[k] : null;
        const words = l ? (l.blank ? "<em>blank on purpose</em>" : esc(lineWords(k, l))) : base && !base.blank ? `<span class="lm-same">same</span>` : `<span class="lm-same">—</span>`;
        return `<td class="lm-cell" data-edit="${esc(e.key)}" data-line="${k}" title="Click to edit">${words}</td>`; };
      const last = e => { const ls = Object.values(e.lines).filter(l => l.at); if (!ls.length) return `<span class="lm-same">—</span>`; const l = ls.sort((a, b) => b.at - a.at)[0]; return `${l.by === "gm" ? `<i class="lm-tag own">yours</i>` : `<span class="lm-same">Angel</span>`} <small>${dayOf(l.at)}</small>`; };
      main = `<div class="lm-head"><b>${esc(g.name)}</b><small>${g.people ? "what every kind of this people starts with" : "these kinds stand on their own"}</small></div>
        <table class="lm-tbl"><tr><th style="width:120px">Line</th>${cols.map(e => `<th>${esc(e.name)}${e.type === "people" ? " (people)" : ""}<a data-rename="${esc(e.key)}" title="Rename${e.type === "kind" ? " or move to another people" : ""}"><i class="fa-solid fa-pen"></i></a><a data-remove="${esc(e.key)}" title="Remove from the library"><i class="fa-solid fa-trash"></i></a></th>`).join("")}</tr>
        ${LIBRARY_LINES.map(k => `<tr><td>${esc(LINE_LABEL[k])}</td>${cols.map(e => cell(e, k)).join("")}</tr>`).join("")}<tr><td>Last changed</td>${cols.map(e => `<td>${last(e)}</td>`).join("")}</tr></table>
        <p class="hint lm-note">A kind stores only what differs from its people (“same” is inherited). Click any cell to edit it. “Knows about its enemies” is never kept in the library: it belongs to one encounter.</p>`;
    }
    if (this.sel === GROUPS) main = groupsAll.length ? `<div class="lm-head"><b>Kinds of group</b><small>a band's nature, to start bands from: warbands, wolf packs, a knight's retinue</small></div>
        <table class="lm-tbl"><tr><th style="width:140px">Line</th>${groupsAll.map(e => `<th>${esc(e.name)}<a data-rename="${esc(e.key)}" title="Rename"><i class="fa-solid fa-pen"></i></a><a data-remove="${esc(e.key)}" title="Remove from the library"><i class="fa-solid fa-trash"></i></a></th>`).join("")}</tr>
        ${NATURE.map(k => `<tr><td>${esc(NATURE_LABEL[k])}</td>${groupsAll.map(e => `<td class="lm-cell" data-nature="${esc(e.key)}" data-line="${k}" title="Click to edit">${e.nature?.[k] ? esc(natureWords(k, e.nature[k])) : `<span class="lm-same">—</span>`}</td>`).join("")}</tr>`).join("")}</table>
        <p class="hint lm-note">A band in an encounter that starts from one of these uses its lines wherever the band itself says nothing. Discipline isn't here: it belongs to each kind of creature. Leaders and plans belong to one encounter.</p>`
      : `<p>No kinds of group yet. Start one with <b>New kind of group…</b> below, or save a band's nature from Monster Minds.</p>`;
    return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main">${main}</div></div>${this.message ? `<div class="lm-msg">${esc(this.message)}</div>` : ""}
      <div class="lm-foot"><button type="button" data-action="import">Import…</button><button type="button" data-action="export">Export all…</button><button type="button" data-action="newPeople">New people…</button><button type="button" data-action="newKind">New kind…</button><button type="button" data-action="newGroup">New kind of group…</button></div>`;
  }
  _replaceHTML(html, content) { content.innerHTML = html; }
  /* a party member's page (9-5, 9-6): which actor it is tied to and what it was learned from, the waiting suggestions with Accept / Keep mine, the
     seven lines with whose words each is, Relink and Export at the foot */
  partyPage(partySide, pages) {
    const side = `<input type="search" class="lm-search" placeholder="Search…" value="${esc(this.search)}">${partySide}<h4 class="leb-sec">Monster peoples and families</h4><div class="lm-it" data-sel="${PEOPLES}">Show the monster peoples</div>`;
    const foot = (btns, far = "") => `<div class="lm-foot">${far}<button type="button" data-action="import">Import…</button><button type="button" data-action="export">Export all…</button>${btns}</div>`;
    if (this.sel.startsWith(PARTY_NEW)) { const a = game.actors.get(this.sel.slice(PARTY_NEW.length));
      return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main"><div class="lm-head"><b>${esc(a?.name ?? "A party member")}</b><small>no page yet</small></div><p>Make a page and Angel plays this character by it whenever she plays them, and learns it from the fights you save to the History. Every line she learns or drafts waits for your Accept.</p></div></div>${this.message ? `<div class="lm-msg">${esc(this.message)}</div>` : ""}${foot(`<button type="button" class="bright" data-make="${esc(a?.id ?? "")}"><i class="fa-solid fa-plus"></i> Make a page</button>`)}`; }
    const e = pages.find(x => x.key === this.sel); if (!e) { this.sel = null; return this._renderHTML(); }
    const actor = game.actors.get(e.actorId), lost = actor ? null : partyLost().find(x => x.entry.key === e.key);
    const last = e.sessions.at(-1), meta = `${actor ? `Tied to the actor “${esc(actor.name)}”` : `<b>Not tied to an actor in this world</b>`} · learned from ${e.sessions.length} session${e.sessions.length === 1 ? "" : "s"}, ${e.fights.length} fight${e.fights.length === 1 ? "" : "s"}${last ? ` · last session ${esc(last)}` : ""}`;
    const lostBox = lost ? `<div class="lm-lost">The actor this page was tied to isn't in this world (it was rebuilt, or the page came from another world).${lost.candidates.length ? ` ${lost.candidates.map(c => `<button type="button" data-relinkto="${esc(c.id)}">Tie it to “${esc(game.actors.get(c.id)?.name ?? c.name)}”</button>`).join(" ")}` : " Use Relink to another actor below."}</div>` : "";
    const sessions = [...new Set(e.suggestions.map(x => x.session).filter(Boolean))], from = sessions.length === 1 ? ` from the session of ${esc(sessions[0])}` : sessions.length ? " from recent sessions" : "";
    const sugg = e.suggestions.length ? `<div class="lm-sugg"><h3 class="leb-sec">${e.suggestions.length} suggestion${e.suggestions.length === 1 ? "" : "s"}${from}</h3>${e.suggestions.map(x => { const was = e.lines[x.line];
      return `<div class="lm-s" data-sid="${esc(x.id)}"><div><b>${esc(PARTY_LABEL[x.line])}:</b> ${was ? `<span class="lm-was">${esc(was.text)}</span> ` : ""}${esc(x.text)}</div><div class="lm-ans"><button type="button" data-answer="accept">Accept</button><button type="button" data-answer="keep">${was ? "Keep mine" : "Leave it out"}</button></div>${x.why ? `<div class="lm-why">Why: ${esc(x.why.replace(/[.\s]+$/, ""))}.${x.seen ? ` ${was ? "Changes a line" : "New line"}, seen in ${x.seen} fight${x.seen === 1 ? "" : "s"}.` : ""}</div>` : ""}</div>`; }).join("")}</div>` : "";
    const rows = PARTY_LINES.map(k => { const l = e.lines[k]; return `<tr><td class="k">${esc(PARTY_LABEL[k])}</td><td class="lm-cell" data-pline="${k}" title="Click to edit">${l ? `${esc(l.text)} ${partyTagHtml(l)}` : `<span class="lm-same">(nothing yet)</span>`}</td></tr>`; }).join("");
    return `<div class="lm-body"><div class="lm-side">${side}</div><div class="lm-main"><div class="lm-head"><b>${esc(e.name)}</b><small>${meta}</small></div>${lostBox}${sugg}
      <table class="lm-ptbl" style="width:100%;border-collapse:collapse">${rows}</table>
      <p class="hint lm-note">Click any line to edit it. Angel never overwrites your words. Keep secrets out of it: a player with the console open could read this page. <i class="fa-solid fa-circle-info" title="Angel plays this character by these lines only while she plays them (an away player, or a companion you ticked), and learns them from the fights you save: never from a fight you discard, or one she played for them. A line seen in only one fight has an orange tag."></i></p></div></div>
      ${this.message ? `<div class="lm-msg">${esc(this.message)}</div>` : ""}${foot(`<button type="button" data-action="relink">Relink to another actor…</button><button type="button" data-action="exportParty">Export this page…</button>`, `<button type="button" class="lm-left" data-remove="${esc(e.key)}"><i class="fa-solid fa-trash"></i> Remove page…</button>`)}`;
  }
  async editParty(k) {
    const e = libraryGet(this.sel); if (!e) return; const l = e.lines[k];
    const data = await input(`${e.name}: ${PARTY_LABEL[k]}`, `<p class="hint">${esc(`${PARTY_HINT[k][0].toUpperCase()}${PARTY_HINT[k].slice(1)}`)}</p><textarea name="text" maxlength="${k === "notes" ? PARTY_CAPS.notes : PARTY_CAPS.line}">${esc(l?.text ?? "")}</textarea><label class="lm-line"><input type="checkbox" name="clear"> Take this line away</label>`); if (!data) return;
    const text = String(data.text ?? "").trim(), next = data.clear || !text ? null : text;
    if ((next ?? null) === (l?.text ?? null)) return;   /* unchanged: nothing is written as hers */
    await partySet(e.key, { [k]: next }); this.message = "Saved."; this.render();
  }
  async addParty() {
    const pick = [...game.actors.filter(a => a.isOfType?.("character") || game.actors.party?.members?.some(m => m.id === a.id))].filter(a => !partyFor(a)).sort((a, b) => a.name.localeCompare(b.name));
    if (!pick.length) return ui.notifications.info("Every character here already has a page.");
    const data = await input("Add a party member", `<p>A character or companion whose way of fighting Angel learns, to play them when you tick them.</p><div class="form-group"><label>Actor</label><select name="actor">${pick.map(a => `<option value="${esc(a.id)}">${esc(a.name)}${a.folder ? ` (${esc(a.folder.name)})` : ""}</option>`).join("")}</select></div>`, "Make a page"); if (!data?.actor) return;
    const r = await partyEnsure(data.actor); this.sel = r.entry.key; this.message = `${r.entry.name}'s page is made.`; this.render();
  }
  async relink(to = null) {
    const e = libraryGet(this.sel); if (!e) return;
    if (!to) { const pick = game.actors.filter(a => (a.isOfType?.("character") || game.actors.party?.members?.some(m => m.id === a.id)) && a.id !== e.actorId && !partyFor(a)).sort((a, b) => a.name.localeCompare(b.name));
      if (!pick.length) return ui.notifications.info("No other character without a page to tie it to.");
      const data = await input(`Relink: ${e.name}`, `<p>Tie this page, with its lines, suggestions and what it was learned from, to another actor: the character was rebuilt, or the page came from another world.</p><div class="form-group"><label>Actor</label><select name="actor">${pick.map(a => `<option value="${esc(a.id)}">${esc(a.name)}${a.folder ? ` (${esc(a.folder.name)})` : ""}</option>`).join("")}</select></div>`, "Relink"); if (!data?.actor) return; to = data.actor; }
    const next = await partyRelink(e.key, to); this.sel = next.key; this.message = `Tied to ${next.name}.`; this.render();
  }
  async exportParty() { const e = libraryGet(this.sel); if (!e) return; const data = { ...libraryExport(), entries: libraryExport().entries.filter(x => x.key === e.key) };
    foundry.utils.saveDataToFile(JSON.stringify(data, null, 2), "application/json", `party-${e.name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase()}.json`); this.message = "Exported this page: Import it in another world, then tie it to the character there."; this.render(); }
  _onRender() {
    const root = this.element, on = (sel, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); Promise.resolve(fn(el)).catch(e => { ui.notifications.error(e.message); console.error(e); }); }));
    on("[data-sel]", el => { this.sel = el.dataset.sel; this.message = ""; this.render(); });
    const box = root.querySelector(".lm-search"); box?.addEventListener("change", () => { this.search = box.value; if (this.search.trim() && /^party/.test(this.sel ?? "")) this.sel = PEOPLES; this.render(); });   /* a search from a party page shows what it found (0.67.2) */
    on("[data-edit]", el => this.editCell(el.dataset.edit, el.dataset.line)); on("[data-pline]", el => this.editParty(el.dataset.pline)); on("[data-relinkto]", el => this.relink(el.dataset.relinkto));
    on("[data-make]", async el => { if (!el.dataset.make) return; const r = await partyEnsure(el.dataset.make); this.sel = r.entry.key; this.message = `${r.entry.name}'s page is made.`; this.render(); });
    on("[data-answer]", async el => { const id = el.closest("[data-sid]")?.dataset.sid; await partyAnswer(this.sel, id, el.dataset.answer); this.message = el.dataset.answer === "accept" ? "Accepted." : "Kept yours."; this.render(); }); on("[data-nature]", el => this.editNature(el.dataset.nature, el.dataset.line)); on("[data-rename]", el => this.rename(el.dataset.rename)); on("[data-remove]", el => this.remove(el.dataset.remove));
    on("[data-action]", el => this[el.dataset.action]());
  }
  async editCell(key, k) {
    const e = libraryGet(key); if (!e) return; const l = e.lines[k] ?? {}, picks = PICKS[k];
    const data = await input(`${e.name}: ${LINE_LABEL[k]}`, `${picks ? `<div class="form-group"><label>${esc(LINE_LABEL[k])}</label><select name="pick"><option value="">(not set)</option>${Object.entries(picks).map(([id, p]) => `<option value="${id}"${l.pick === id ? " selected" : ""}>${esc(p.label)}</option>`).join("")}</select></div>` : ""}
      <textarea name="text" maxlength="${k === "notes" ? CAPS.storeNotes : CAPS.store}" placeholder="${k === "pronoun" ? "only for “other…”: your own words, as xe / xem / xyr" : picks ? "or your own words" : "your own words"}">${esc(l.blank ? "" : l.text ?? "")}</textarea>${(SUGGEST[k] ?? []).length ? `<p class="hint">For example: ${SUGGEST[k].map(esc).join("; ")}.</p>` : ""}
      ${e.type === "kind" ? `<label class="lm-line"><input type="checkbox" name="same"> Same as its people (take this kind's own line away)</label><label class="lm-line"><input type="checkbox" name="blank"${l.blank ? " checked" : ""}> Blank on purpose (don't use its people's line either)</label>` : `<label class="lm-line"><input type="checkbox" name="same"> Take this line away</label>`}`); if (!data) return;
    const line = data.same ? null : data.blank ? { blank: true } : cleanLine(k, { text: data.text, pick: data.pick || undefined });
    /* a party member's name in library text: asked, not refused, since a name can also be an everyday word; the packet's own gate still holds the line back from any monster that doesn't perceive them */
    if (line && !line.blank) { const w = lineWarnings(line.text, partyPeople(canvas.scene)); if (w.names.length && !await DialogV2.confirm({ window: { title: "A party member's name" }, ...verbs("Save it", "Don't save"), content: `<p>“${esc(w.names[0])}” is a party member's name, or part of one. Library text is used in every encounter, so it should name nobody; a monster is only told a line like this while it perceives that creature.</p><p>Save it anyway?</p>`, rejectClose: false })) return; }
    await libraryPut({ ...e, lines: { [k]: line } }, { by: "gm" }); this.message = "Saved."; this.render();
  }
  /* a kind of group's line (0.26.0) */
  async editNature(key, k) {
    const e = libraryGet(key); if (!e) return; const l = e.nature?.[k] ?? {}, picks = NATURE_PICKS[k];
    const data = await input(`${e.name}: ${NATURE_LABEL[k]}`, `${picks ? `<div class="form-group"><label>${esc(NATURE_LABEL[k])}</label><select name="pick"><option value="">(not set)</option>${Object.entries(picks).map(([id, p]) => `<option value="${id}"${l.pick === id ? " selected" : ""}>${esc(p.label)}</option>`).join("")}</select></div>` : ""}
      <textarea name="text" maxlength="${BAND_CAPS.line}" placeholder="${picks ? "or your own words" : "your own words"}">${esc(l.text ?? "")}</textarea>${(NATURE_SUGGEST[k] ?? []).length ? `<p class="hint">For example: ${NATURE_SUGGEST[k].map(esc).join("; ")}.</p>` : ""}
      <label class="lm-line"><input type="checkbox" name="same"> Take this line away</label>`); if (!data) return;
    const line = data.same ? null : cleanPart({ text: data.text, pick: data.pick || undefined }, { picks: picks ?? null });
    if (line) { const w = lineWarnings(line.text, partyPeople(canvas.scene)); if (w.names.length && !await DialogV2.confirm({ window: { title: "A party member's name" }, ...verbs("Save it", "Don't save"), content: `<p>“${esc(w.names[0])}” is a party member's name, or part of one. Library text is used in every encounter, so it should name nobody.</p><p>Save it anyway?</p>`, rejectClose: false })) return; }
    await libraryPut({ type: "band", key: e.key, nature: { [k]: line ? { text: line.text, ...(line.pick ? { pick: line.pick } : {}) } : null } }, { by: "gm" }); this.message = "Saved."; this.render();
  }
  async newGroup() {
    const data = await input("New kind of group", `<p>A kind of group holds a band's nature, to start bands from in any encounter: a goblin warband, a wolf pack, a knight's retinue.</p><div class="form-group"><label>Name</label><input type="text" name="name" maxlength="${CAPS.name}" autofocus></div>`, "Create"); if (!data?.name?.trim()) return;
    const r = await libraryPut({ type: "band", name: data.name, nature: {} }, { by: "gm" }); if (!r.created) ui.notifications.info("The library already has a kind of group of that name.");
    this.sel = GROUPS; this.message = `${r.entry.name} ${r.created ? "added" : "is here"}. Click a cell to write its lines.`; this.render();
  }
  async rename(key) {
    const e = libraryGet(key); if (!e) return; const peoples = libraryEntries().filter(x => x.type === "people");
    const data = await input(`Rename: ${e.name}`, `<div class="form-group"><label>Name</label><input type="text" name="name" maxlength="${CAPS.name}" value="${esc(e.name)}"></div>${e.type === "kind" ? `<div class="form-group"><label>Its people or family</label><select name="people"><option value="">(none)</option>${peoples.map(p => `<option value="${esc(p.key)}"${p.key === e.people ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>` : ""}`); if (!data?.name?.trim()) return;
    await libraryPut({ ...e, name: data.name, ...(e.type === "kind" ? { people: data.people || null } : {}), lines: {}, nature: {} }, { by: "gm" }); this.message = "Saved."; this.render();
  }
  async remove(key) {
    const e = libraryGet(key); if (!e) return; const n = e.type === "people" ? libraryEntries().filter(x => x.people === key).length : 0;
    if (!await DialogV2.confirm({ window: { title: "Remove from the library" }, ...verbs("Remove it", "Keep it"), content: `<p>Remove <b>${esc(e.name)}</b> from the Minds Library? This can't be undone.${n ? ` Its ${n} kind${n === 1 ? "" : "s"} stay, with no people.` : ""}</p>`, rejectClose: false })) return;
    await libraryRemove(key); this.message = `${e.name} removed.`; this.render();
  }
  async newPeople() {
    const data = await input("New people or family", `<p>A people or family holds what all its kinds share: goblins, wolves and dogs, mindless undead.</p><div class="form-group"><label>Name</label><input type="text" name="name" maxlength="${CAPS.name}" autofocus></div>`, "Create"); if (!data?.name?.trim()) return;
    if (libraryGet(peopleKey(data.name))) return ui.notifications.warn("The library already has a people of that name.");
    const r = await libraryPut({ type: "people", name: data.name, lines: {} }, { by: "gm" }); this.sel = r.entry.key; this.message = `${r.entry.name} added. Click a cell to write its lines.`; this.render();
  }
  async newKind() {
    const first = await input("New kind of creature", `<p>Which creature? Type part of its name.</p><div class="form-group"><label>Creature</label><input type="text" name="q" autofocus></div>`, "Search"); if (!first?.q?.trim()) return;
    const found = await findCreatures(first.q, 20); if (!found.length) return ui.notifications.warn("No creature of that name was found.");
    const peoples = libraryEntries().filter(x => x.type === "people");
    const data = await input("New kind of creature", `<div class="form-group"><label>Creature</label><select name="uuid">${found.map(r => `<option value="${esc(r.uuid)}">${esc(r.name)}, level ${r.level}: ${esc(r.pack)}</option>`).join("")}</select></div><div class="form-group"><label>Its people or family</label><select name="people"><option value="">(none)</option>${peoples.map(p => `<option value="${esc(p.key)}"${p.key === this.sel ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>`, "Create"); if (!data?.uuid) return;
    const actor = await fromUuid(data.uuid), kind = actor ? kindFacts(actor) : null; if (!kind) return ui.notifications.warn("That creature couldn't be read.");
    if (libraryGet(kind.key)) { this.sel = libraryGet(kind.key).people ?? NO_PEOPLE; this.message = `${kind.kindName} is already in the library.`; return this.render(); }
    await libraryPut({ type: "kind", key: kind.key, name: kind.kindName, people: data.people || null, lines: {} }, { by: "gm" }); this.sel = data.people || NO_PEOPLE; this.message = `${kind.kindName} added. Click a cell to write its lines.`; this.render();
  }
  async export() { const data = libraryExport(); foundry.utils.saveDataToFile(JSON.stringify(data, null, 2), "application/json", "minds-library.json"); this.message = `Exported ${data.entries.length} entr${data.entries.length === 1 ? "y" : "ies"}.`; this.render(); }
  async import() {
    const picked = await new Promise(resolve => { const f = document.createElement("input"); f.type = "file"; f.accept = ".json,application/json"; f.addEventListener("change", () => resolve(f.files?.[0] ?? null)); f.addEventListener("cancel", () => resolve(null)); f.click(); }); if (!picked) return;
    let data = null; try { data = JSON.parse(await picked.text()); } catch (e) { return ui.notifications.warn("That file couldn't be read as a library export."); }
    const plan = await libraryImport(data); if (!plan.ok) return ui.notifications.warn(plan.reason);
    const count = s => plan.rows.filter(r => r.status === s), fresh = count("new"), same = count("match"), clash = count("collision");
    if (!fresh.length && !clash.length) { this.message = `Nothing to import: all ${same.length} entries are already here, the same.`; return this.render(); }
    const answer = await input("Import into the Minds Library", `<p>${fresh.length} new, ${same.length} already here and the same, ${clash.length} here but different.</p>${fresh.length ? `<p><b>New:</b> ${fresh.map(r => esc(r.entry.name)).join(", ")}</p>` : ""}
      ${clash.length ? `<p><b>Different here.</b> Tick the ones to replace with the file's; the others keep yours.</p>${clash.map((r, i) => `<label class="lm-line"><input type="checkbox" name="take_${i}"> ${esc(r.entry.name)}</label>`).join("")}` : ""}`, "Import"); if (!answer) return;
    const theirs = clash.filter((r, i) => answer[`take_${i}`]).map(r => r.entry.key), done = await libraryImport(data, { apply: true, theirs });
    this.message = `Imported: ${done.added} added, ${done.replaced} replaced, ${done.kept} kept as yours.`; this.render();
  }
}
