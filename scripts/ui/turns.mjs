/* The Monster Turns window: GM only. Who's ticked, and the plan card for the turn in hand. PF2e HUD's tracker is left alone. */
import { LINE_LABEL, MINDS } from "../minds.mjs";
import { BAND_GO, HELD_LABEL } from "../bands.mjs";
import { CHANGEABLE, untouched, NOTE_MAX, SIDES, WORD, applyEdits, idlePlan, plainSquares, changeProblem, planPrint, describeChanges, describeStep, editableParts, finishedOf, isMove, listWords, stepLabels, costed, tookTurn, mainButton, noteWords } from "../turn.mjs";
import { tickGroups, groupChanges } from "./ticks.mjs";
import { esc } from "../journal.mjs";
/* her own words and names, never read for pronoun markers by the window's net (0.32.0 review 2): a brace as an HTML entity isn't a marker */
/* a world switch of ours, off when it isn't registered */
const setting = key => { try { return !!game.settings.get(ID, key); } catch { return false; } };
const NEW_PLAN = "Make a different plan this time: not the same actions again.";
const escW = s => esc(s).replace(/\{/g, "&#123;").replace(/\}/g, "&#125;");
import { handLine } from "../hand.mjs";
import { countingDown, goneWords, skipShown, makesItself, offerWords, readyWords, readiedWords } from "../react.mjs";
import { rollEveryone, unrolled } from "../table.mjs";
import { partyGoal, partyGoalUnclear, setPartyGoal, acceptPlan, ownerLeft, handPast, openWindows, isPrompt, monsterDown, apiLight, apiLightLeft, apiLinkState, readBeat, barriersOf, readiedNow, readyAct, removeBarrier, notebookOf, previewRemember, rememberAdd, rememberCross, sceneOf, giveOrder, orderCard, orderPreview, setHearCall, acceptYield, backInFight, cancelSpeak, gmSpeak, prisonerList, refuseYield, speakPreview, yieldedList, answerCommand, commandList, commandResult, pointCard, sideList, askAngel, cancelChange, changePlan, previewNote, applySetting, partyMember, runnable, brainListening, bringBack, runnerName, escapedList, extendMap, extendProblem, letGo, letBandGo, bandStillFighting, notePress, brainSeenAt, clock, currentRequest, doIt, hold, lastNote, playMyself, rollFor, runnerProblem, answerReaction, continueReactions, otherReactions, doReaction, skipReaction, monsterReactionsLeft, partyReactors, trackLine, setReactionUsed, chooseFor, apiNoteNow, apiWakeNow, endTurn, endTurnState, closeOwed, fightNow, fightRoute, isDown, modelOf, ownerOnline, playerChar, setModelPick, setRoute, wakeAngel, askAgain, fleeAllowed, setFlee, answerLook, dismissLook, lookNow } from "../fight.mjs";
import { seesWords } from "../perceive.mjs";
import { ID, tidOf } from "../builder.mjs";
import { gridSquares } from "../place.mjs";
import { Held, isHeld, watchPress } from "./hold.mjs";
import { Placed, addStyle, besideTurns, verbs } from "./frame.mjs";
import { GM_LINE_MAX } from "../memory.mjs";
import { SAY_CAP, whoUnderstands } from "../speech.mjs";
import { ORDER_CAPS, QUICK, orderWords } from "../orders.mjs";
import { LISTEN_MS, MAX_TRIES, stallWords } from "../brain.mjs";
import { MODELS, MODEL_WORDS, ROUTES, ROUTE_WORDS, WAKE_MS, listenLine, modelName, whoGets } from "../route.mjs";
import { pronounOf } from "../library.mjs";
import { changeWords, lineName, lookEndWords, lookWho, openItems } from "../look.mjs";
import { namer } from "../history.mjs";
import { pro } from "../pronoun.mjs";
import { owedLines } from "../owed.mjs";
import { OWED_STYLE, aimOwed, askEndTurn, dropAim, keepAim, owedHTML } from "./owed.mjs";
/* a creature's own pronoun, for `pro` (0.30.1): every card and row is written about its creature with markers and turned here */
const formsFor = (c, id) => { try { return pronounOf(sceneOf(c)?.tokens.get(id), c); } catch (e) { console.warn(`${ID} | pronoun`, e); return undefined; } };   /* undefined reads as "it" */
/* 0.68.0 (Rhea's window redesign): only Foundry's own variables and the shared look of frame.mjs, so both themes work; what matters stands out by
   weight and place, a meaning colour is a bar at the left or a word, never a filled box. */
const STYLE = `.leb-turns .window-content{padding:0}.leb-party .window-content,.leb-who .window-content{overflow-y:auto}
.leb-turns .leb-top{flex:0 0 auto;padding:.75rem 1rem .625rem;border-bottom:1px solid var(--leb-line)}.leb-turns .leb-body{flex:1 1 auto;min-height:0;overflow-y:auto;padding:.5rem 1rem .75rem;scrollbar-gutter:stable}
.leb-turns .leb-headline{display:flex;align-items:baseline;gap:.75rem}.leb-turns .leb-name,.leb-turns .leb-state{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.leb-turns .leb-name{flex:1 1 auto;min-width:0;font-size:var(--font-size-20);font-weight:bold;color:var(--color-text-emphatic)}.leb-turns .leb-stateline{display:flex;align-items:center;gap:.75rem;min-height:2rem}.leb-turns .leb-state{flex:1 1 auto;min-width:0}.leb-turns .leb-stateline button{width:auto;white-space:nowrap}
.leb-turns .leb-angel{flex:0 0 auto;margin-left:auto;white-space:nowrap}.leb-turns .leb-angel>i:first-child{font-size:.7em;vertical-align:.1em;margin-right:.25rem}.leb-turns .leb-angel.leb-warn{font-weight:bold}
.leb-turns .leb-main{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.2fr);gap:.5rem;margin-top:.25rem}.leb-turns .leb-alone{margin:.5rem 0 0}.leb-turns .leb-main .leb-accept{grid-column:span 2}.leb-turns .leb-main button{width:100%;min-width:0;white-space:nowrap;padding:0 .5rem}
.leb-turns .leb-key{margin-left:.375rem;padding:0 .3rem;border:1px solid currentColor;border-radius:3px;font-size:var(--font-size-14);font-family:inherit;font-weight:normal;line-height:1.2;opacity:.75;background:none;color:inherit;box-shadow:none}
.leb-fight .leb-mine{color:var(--color-form-hint)}.leb-fight .leb-tag{color:var(--color-form-hint);white-space:nowrap}.leb-fight .leb-tag::before{content:"\\00b7\\00a0"}.leb-fight .leb-tag-warn,.leb-fight .leb-tag-bad{color:var(--leb-warn)}.leb-fight .leb-tag-ok{color:var(--leb-ok)}
.leb-fight .leb-box{border-left:3px solid var(--leb-line);padding:.125rem 0 .125rem .625rem;margin:.375rem 0}.leb-fight .leb-box-note{white-space:pre-line}.leb-fight .leb-box-ok{border-color:var(--leb-ok)}.leb-fight .leb-box-warn,.leb-fight .leb-box-bad{border-color:var(--leb-warn)}
.leb-fight .leb-btns{display:flex;gap:.5rem;margin:.375rem 0 .25rem;flex-wrap:wrap}.leb-fight .leb-btns .leb-gap{flex:1}.leb-fight .leb-btns button{flex:0 1 auto;width:auto;white-space:nowrap}
.leb-turns .leb-card{padding:.375rem 0 .5rem;border-bottom:1px solid var(--leb-line);margin-bottom:.375rem}
.leb-turns .leb-lookline{display:flex;gap:.5rem;align-items:baseline;padding:0 0 .25rem;color:var(--color-form-hint)}.leb-turns .leb-lookline>span{flex:1;min-width:0}.leb-turns .leb-lookline>button{flex:0 0 auto;width:auto;height:auto;min-height:0;padding:0 .375rem;line-height:1.4}
.leb-turns .leb-ask{margin:.125rem 0 .5rem}
.leb-turns .leb-why{margin:.25rem 0 .5rem}
.leb-turns ul.leb-steps{list-style:none;padding:0;margin:.375rem 0 .5rem}.leb-turns ul.leb-steps li{margin:.125rem 0;padding:.3125rem .5rem .3125rem .625rem;border-left:3px solid transparent}
.leb-turns ul.leb-steps li.leb-next{border-left-color:var(--color-warm-1);background:var(--leb-next);font-weight:bold;color:var(--color-text-emphatic)}.leb-turns ul.leb-steps li>i.leb-ok{margin-right:.375rem}.leb-turns ul.leb-steps li .leb-box{font-weight:normal}
.leb-turns .leb-left{font-weight:normal;color:var(--color-form-hint)}
.leb-turns .leb-rows{margin-top:.25rem}.leb-turns .leb-row{display:grid;grid-template-columns:1.25rem 7.75rem minmax(0,1fr) auto;gap:0 .5rem;align-items:baseline;padding:.375rem 0;border-top:1px solid var(--leb-line)}.leb-turns .leb-card+.leb-rows>.leb-row:first-child{border-top:0}.leb-turns .leb-row>i{color:var(--color-form-hint);text-align:center}.leb-turns .leb-row>.leb-k{color:var(--color-form-hint)}.leb-turns .leb-row button{width:auto;white-space:nowrap}
.leb-turns .leb-row .leb-line{display:flex;gap:.5rem;align-items:center;justify-content:space-between;margin:.125rem 0}
.leb-turns .leb-of{display:flex;gap:.5rem;align-items:center;margin-top:.375rem}.leb-turns .leb-of label{flex:0 0 auto;min-width:5rem}.leb-turns .leb-of input[type=text]{flex:1;min-width:0}.leb-turns .leb-of select{flex:0 1 auto;width:auto;min-width:9rem}.leb-turns .leb-of button{width:auto;flex:0 0 auto}.leb-turns .leb-of .leb-mine{flex:1 1 auto;min-width:0}
.leb-turns button.leb-sel{border-color:var(--color-warm-1);box-shadow:0 0 0 1px var(--color-warm-1);font-weight:bold}
.leb-turns .leb-hear{margin-top:.375rem}.leb-turns .leb-hr{display:grid;grid-template-columns:1rem 1fr auto;gap:.375rem;align-items:start;margin:.125rem 0}.leb-turns .leb-sy .leb-hr{grid-template-columns:1rem 1fr}.leb-turns .leb-hr input{margin:0 .25rem 0 0;vertical-align:middle}.leb-turns .leb-yes{color:var(--leb-ok)}.leb-turns .leb-no{color:var(--leb-warn)}
.leb-turns .leb-nb{margin:.25rem 0;padding:.25rem 0}.leb-turns .leb-nb summary{cursor:var(--cursor-pointer);font-weight:bold}.leb-turns .leb-nb ul{margin:.125rem 0 .375rem;padding-left:0;list-style:none}.leb-turns .leb-nb li{margin:.125rem 0;display:flex;gap:.375rem;align-items:flex-start}.leb-turns .leb-nb li>span.leb-lt{flex:1}.leb-turns .leb-nb .leb-grey{color:var(--color-form-hint);font-style:italic}.leb-turns .leb-nb .leb-x .leb-lt{text-decoration:line-through;color:var(--color-form-hint)}.leb-turns .leb-nb button{flex:0 0 auto;width:auto;height:1.75rem;min-height:0;padding:0 .5rem}.leb-turns .leb-nb li button:not(:hover,:focus-visible){background:none;border-color:transparent}.leb-turns .leb-nbadd{display:flex;gap:.375rem}.leb-turns .leb-nbadd input{flex:1}
.leb-turns .leb-er{margin:.375rem 0;padding:.375rem 0;border-top:1px solid var(--leb-line)}.leb-turns .leb-sec+.leb-er{margin-top:0;border-top:0}.leb-turns .leb-er.leb-out .leb-et{text-decoration:line-through;color:var(--color-form-hint)}.leb-turns .leb-ef{display:flex;flex-wrap:wrap;gap:.375rem .75rem;align-items:center;margin-top:.25rem}.leb-turns .leb-ef label,.leb-turns .leb-ef span{display:inline-flex;align-items:center;gap:.375rem}.leb-turns .leb-ef input[type=number]{width:3.5rem}.leb-turns .leb-ef select{flex:1;min-width:8rem;width:auto}.leb-turns .leb-ef button{width:auto}.leb-turns .leb-edit textarea{width:100%;min-height:3.5rem}
.leb-turns .leb-prev{border-left:3px solid var(--leb-ok);padding-left:.625rem}
.leb-fight .leb-prr{display:flex;gap:.5rem;align-items:center;margin:.125rem 0}.leb-fight .leb-prr input{flex:0 0 auto}.leb-fight .leb-prx{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;margin:.125rem 0 .375rem 1.75rem}.leb-fight .leb-prx button{width:auto;flex:0 0 auto}.leb-fight .leb-rd{font-weight:bold;flex:1 1 8rem;min-width:0}.leb-fight .leb-prx[data-rdtoken]{flex-wrap:nowrap}
.leb-who .leb-o{display:grid;grid-template-columns:minmax(0,1fr) 3.25rem 3.25rem;gap:.375rem;align-items:center;padding:.125rem .375rem;min-height:1.75rem;border-left:3px solid transparent}.leb-who .leb-order.leb-m .leb-o{grid-template-columns:minmax(0,1fr) 3.25rem 3.25rem 7rem}
.leb-who .leb-o>input,.leb-who .leb-o>span.leb-c{justify-self:center;margin:0}.leb-who .leb-o select{width:100%}.leb-who .leb-order{margin-top:.75rem}
.leb-who .leb-o.leb-oh2{color:var(--color-form-hint);border-bottom:1px solid var(--leb-line)}.leb-who .leb-o.leb-now{border-left-color:var(--color-warm-1);background:var(--leb-next)}.leb-who .leb-o.leb-now>span{font-weight:bold}
.leb-who .leb-o.leb-gone>span:first-child{text-decoration:line-through;color:var(--color-form-hint)}.leb-who .leb-order .leb-o.leb-pl{grid-template-columns:1fr;color:var(--color-form-hint)}.leb-who .leb-o.leb-grp1{border-top:1px solid var(--leb-line);margin-top:.375rem;padding-top:.375rem}
.leb-who .leb-o.leb-several{color:var(--color-form-hint)}.leb-who .leb-o select{font-weight:normal}.leb-who .leb-o select.leb-pick{font-weight:bold}.leb-who .leb-order .leb-o.leb-y{grid-template-columns:minmax(0,1fr) auto auto}.leb-who .leb-o.leb-y button{width:auto;white-space:nowrap}${OWED_STYLE}`;
/** What a monster has left of what a step spent (0.46.0; Rhea at the live test: "when a power or use is used, the amount they have left should be
    stated"), read from its sheet now: a spontaneous caster's slots of that rank, a prepared caster's copies of that spell at that rank, an innate
    spell's uses, Focus Points, or an ability's uses by its frequency. "" for a cantrip, a Sustain, or anything with no limit. */
function leftWords(actor, s, packet) {
  if (!actor) return "";
  try {
    if (s.do === "spell" && !s.sustain) {
      const e = actor.spellcasting?.get?.(s.entryId), sp = e?.spells?.get?.(s.spellId) ?? actor.items.get(s.spellId); if (!e || !sp || sp.isCantrip) return "";
      if (e.isFocusPool || Number(sp.system.cast?.focusPoints) > 0) { const f = actor.system.resources?.focus; return f?.max ? `${f.value} of ${f.max} Focus Points left` : ""; }
      if (e.isInnate) { const u = sp.system.location?.uses; return u?.max ? `${u.value} of ${u.max} uses left` : ""; }
      const slot = e.system?.slots?.[`slot${s.rank}`]; if (!slot) return "";
      if (e.isPrepared && !e.isFlexible) { const same = (slot.prepared ?? []).filter(p => p?.id === s.spellId), left = same.filter(p => !p.expended).length; return same.length ? `${left} of ${same.length} rank ${s.rank} ${sp.name} prepared left` : ""; }
      return slot.max ? `${slot.value} of ${slot.max} rank ${s.rank} slots left` : "";
    }
    if (s.do === "ability") {
      const base = String(s.item ?? "").replace(/-\d+$/, ""), it = actor.items.find(i => (i.slug ?? game.pf2e.system.sluggify(i.name)) === base), f = it?.system?.frequency;
      return f?.max ? `${f.value ?? 0} of ${f.max} uses left${f.per ? ` per ${({ PT1M: "minute", PT10M: "10 minutes", PT1H: "hour", PT24H: "day", P1W: "week", P1M: "month" })[f.per] ?? String(f.per).toLowerCase()}` : ""}` : "";
    }
  } catch (e) { console.warn(`${ID} | left`, e); }
  return "";
}
/** A question to reactors as the card shows it (0.20.0): who is asked, the GM's own rows with React and Pass, and Continue. Also used under a monster's
    own reaction (0.21.0), whose hit can be Shield Blocked. */
function rxHtml(rx, c) { if (!rx) return ""; const ans = rx.answers ?? {}, left = countingDown(rx.list, ans, rx.until, clock()) ? Math.ceil((rx.until - clock()) / 1000) : null;   /* only while a player still has time to answer */
        const several = new Set(rx.list.filter(x => x.to === "gm").map(x => x.name)).size > 1;
        const rows = rx.list.map(x => { const a = ans[x.id], gone = (!a || a === "react") && ownerLeft(c, x), gm = x.to === "gm" || gone;   /* 0.79.0: its player left: the GM's to finish */
          /* a row can name its own two answers (0.27.0: Weight of Guilt's Stupefied 2 or Enfeebled 2) */
          const L = x.labels, state = a === "done" ? (L ? `chose ${L.react}` : "used it") : a === "react" ? "is rolling it" : a === "pass" ? (L ? `chose ${L.pass}` : "passed") : a === "timeout" ? (L ? `didn't answer in time: ${L.pass}` : "didn't answer in time") : a === "continue" ? (L ? L.pass : "skipped") : gm ? "yours to answer" : "asked in their window";
          const btns = gm && !a ? `<div class="leb-btns"><button type="button" data-rx="react" data-row="${esc(x.id)}">${several ? `${esc(x.name)}: ` : ""}${esc(L?.react ?? x.reaction)}</button><button type="button" data-rx="pass" data-row="${esc(x.id)}">${esc(L?.pass ?? "Pass")}</button></div>` : gm && a === "react" ? `<div class="leb-btns"><button type="button" data-rx="done" data-row="${esc(x.id)}">Done</button></div>` : "";
          return `<p>${esc(x.name)}: ${esc(x.reaction)}${x.ally && x.kind ? ` for ${esc(x.kind)}` : ""}${x.detail ? ` (${esc(x.detail)})` : ""}, ${state}.</p>${gone ? `<p>${esc(goneWords(x.name, a))}</p>` : ""}${btns}`; }).join("");
        return `<div class="leb-box leb-box-warn leb-react"><p><b>Reactions</b>: ${esc(String(rx.list[0]?.gmWords ?? rx.list[0]?.words ?? "").replace(/\s*React with .*$/, ""))}${left != null ? ` ${rx.list.some(x => x.to === "gm") ? "Players' answers pass" : "They pass"} in about ${left} s.` : ""}</p>${rows}${skipShown(rx.list, ans) ? `<div class="leb-btns"><button type="button" data-rx="cont" title="Skip every reaction not answered yet and carry on"><i class="fa-solid fa-forward"></i> Skip the rest</button></div>` : ""}</div>`; }
/** A monster's repent or refuse (0.27.0; Rhea, 2026-11-11): the question while it is open, with the GM's own two buttons. They are always there: for a
    monster she plays, and for one of Angel's when the thinker doesn't answer. */
function choiceHtml(r, name, on, auto = false) { const c = r?.choice; if (!c || c.answer) return "";
  const who = c.angel && !c.gaveUp ? (on ? "Angel is choosing for {them}; you can answer instead." : "Angel isn't listening: choose for {them}.") : c.gaveUp ? "Angel couldn't choose: yours to answer." : "Yours to answer.", late = auto && !r.reaction?.hand ? " With no answer in time {they} {refuses|refuse}." : "";
  return `<div class="leb-box leb-box-warn leb-react"><p><b>Glimpse of Redemption</b> (${esc(c.by)}): ${esc(name ?? "The monster")} must repent or refuse for {their} blow on ${esc(c.allyName ?? "an ally")}. ${who}${late}</p><div class="leb-btns"><button type="button" data-choose="repent" title="The ally is unharmed by this damage"><i class="fa-solid fa-dove"></i> Repent</button><button type="button" data-choose="refuse" title="The ally resists the damage, and the monster is enfeebled 2 (or stupefied 2) until the end of {their} next turn"><i class="fa-solid fa-hand-fist"></i> Refuse</button></div></div>`; }
/** The window's monsters as plain rows for the group ticks. A kind is the creature a token was made from (its base actor's name: PF2e gives an unlinked
    token's own actor the token's name, so that can't be used, seen live 2026-11-10), with "Elite" or "Weak" in front when PF2e's adjustment is on it
    (the adjustment renames nothing), so a renamed or numbered token stays with its kind and an Elite one is its own. Anything on the party's side or owned by a player (a party member the GM plays, an NPC ally, a summon
    or companion built as an NPC) is marked `party` and is in no group: one click must never hand Angel a creature that isn't an enemy (0.22.0 review). */
const kindOf = x => { const base = x.token.baseActor?.name ?? x.actor?.name ?? x.token.name, adj = x.actor?.isElite ? "Elite" : x.actor?.isWeak ? "Weak" : "";
  return adj && !new RegExp(`^${adj}\\b`, "i").test(base) ? `${adj} ${base}` : base; };   /* a world actor already named "Elite Wolf" isn't prefixed twice */
const tickRows = c => c.combatants.filter(x => x.token && runnable(x.token)).map(x => ({ id: x.token.id, name: x.token.name, kind: kindOf(x),
  party: partyMember(x.actor) || x.actor?.alliance === "party" || !!x.actor?.hasPlayerOwner, run: !!x.token.getFlag(ID, "run"), auto: !!x.token.getFlag(ID, "auto") }));
/** The party's reaction boxes (0.27.0; Rhea, 2026-11-11), in their own small window since 0.40.0 (F-2, her sample 3/4): tick = used this round, with
    how it was ticked; hers to click for anyone; each clears when that character's turn begins. A character with its box ticked, or Delaying, isn't
    asked. Readied actions, earth barriers and the Track list show here too. */
function partyHtml(c) {
  const pr = partyReactors(c), party = pr.length ? `<div class="leb-pr">${pr.map(x => { const u = x.used;
      const how = u ? `used${u.reaction ? `: ${esc(u.reaction)}` : ""} (${u.by === "hand" ? `ticked by hand${u.user ? `, ${esc(u.user)}` : ""}` : u.by === "card" ? "its card in chat" : u.by === "ready" ? `Now!${u.user ? `, ${esc(u.user)}` : ""}` : "the module's question"})` : x.delaying ? pro("Delaying: no reactions until {they} {is|are} back in the order", formsFor(c, x.id)) : x.cant ? pro(`can't react now: ${x.cant.replace(/\.$/, "")}`, formsFor(c, x.id)) : "ready";
      /* Readied (0.35.0, sample 6): the trigger the player typed, Now! for a character played here, and Clear */
      const rd = x.ready ? `<div class="leb-prx" data-rdtoken="${esc(x.id)}"><span class="leb-rd">Readied${x.ready.trigger ? `: ${esc(x.ready.trigger)}` : ""}</span>${u ? "" : `<button type="button" data-rd="now" title="${esc(x.name)} takes the readied action now: the monster's turn stops before the next step"><i class="fa-solid fa-bolt"></i> Now!</button>`}<button type="button" data-rd="clear" title="${esc(x.name)} is no longer readied"><i class="fa-solid fa-xmark"></i> Clear</button></div>` : "";
      return `<label class="leb-prr" data-rxtoken="${esc(x.id)}" title="Tick when ${esc(x.name)} has used ${pro("{their}", formsFor(c, x.id))} reaction this round; untick to give it back"><input type="checkbox" ${u ? "checked" : ""}> <span>${esc(x.name)} <span class="leb-mine">${how}</span></span></label>${rd}`; }).join("")}${barriersOf(c).map(b => `<div class="leb-prx" data-barrier="${esc(b.key)}"><span>${esc(b.casterName)}'s earth barrier (${esc(b.label)}): ${Math.max(0, b.hp)}/${b.max} HP, ${b.left} round${b.left === 1 ? "" : "s"} left</span><button type="button" data-bar="remove" title="Take the barrier off the map now"><i class="fa-solid fa-trash"></i> Remove now</button></div>`).join("")}${c.started ? `<p class="leb-mine leb-track">${esc(trackLine(c))}</p>` : ""}</div>` : "";   /* the Track list (0.39.0, sample 6) */
  return party ? `${party}<p class="hint">Tick when a reaction is used this round; untick to give it back.</p>` : "<p>No party reactions to track in this fight.</p>";
}
/** The party window's controls, bound on whichever window shows the rows. */
function bindParty(root, c, app) {
  root.querySelectorAll("[data-rdtoken] [data-rd]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); el.disabled = true; readyAct(c, el.closest("[data-rdtoken]").dataset.rdtoken, el.dataset.rd).catch(e => { ui.notifications.error(e.message); el.disabled = false; }); }));
  root.querySelectorAll("[data-barrier] [data-bar]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); el.disabled = true; removeBarrier(c, el.closest("[data-barrier]").dataset.barrier).catch(e => ui.notifications.error(e.message)); }));
  root.querySelectorAll(".leb-prr input[type=checkbox]").forEach(el => el.addEventListener("change", () => { el.disabled = true; setReactionUsed(c, el.closest("[data-rxtoken]").dataset.rxtoken, el.checked).catch(e => { ui.notifications.error(e.message); if (app.rendered) app.render(); }); }));
}
/** How the main button's key reads, for the button itself; "" when the key was taken off in Configure Controls. */
const mainKey = () => { try { const b = game.keybindings.get(ID, "mainStep")?.[0]; if (!b) return ""; const KM = foundry.helpers.interaction.KeyboardManager; return [...(b.modifiers ?? []), KM.getKeycodeDisplayString(b.key)].join("+"); } catch { return ""; } };
/** The small windows that belong to Monster Turns: drawn again with it, closed with it, GM only. */
class SideApp extends Placed(Held(foundry.applications.api.ApplicationV2)) {
  constructor(turns, options) { super(options); this.turns = turns; }
  get beside() { return besideTurns(); }
  async _renderHTML() { addStyle("leb-turns-style", STYLE); const c = this.turns?.combat; return c ? pro(this.body(c)) : "<p>No fight on this scene.</p>"; }
  _replaceHTML(html, content) { const top = content.scrollTop; content.innerHTML = html; content.scrollTop = top; }
  _onRender() { const c = this.turns?.combat; if (c) this.bind(this.element, c); }
  async _onClose(options) { if (this.turns?.[this.constructor.SLOT] === this && this.turns.rendered) this.turns.render(); return super._onClose?.(options); }
}
/** The Party reactions window (0.40.0, F-2): opened from the "Party reactions" line of Monster Turns. */
export class PartyApp extends SideApp {
  static SLOT = "_party";
  static DEFAULT_OPTIONS = { id: "leb-party", classes: ["leb-ui", "leb-fight", "leb-party"], window: { title: "Party reactions", icon: "fa-solid fa-shield-halved", resizable: true }, position: { width: 420, height: "auto", left: 590, top: 60 } };
  body(c) { return partyHtml(c); }
  bind(root, c) { bindParty(root, c, this); }
}
/** Who plays (0.68.0, EBW-2): the fight's own settings and the turn order with its ticks, which stood at the top of Monster Turns before. */
export class WhoApp extends SideApp {
  static SLOT = "_who";
  static DEFAULT_OPTIONS = { id: "leb-who", classes: ["leb-ui", "leb-fight", "leb-who"], window: { title: "Who plays", icon: "fa-solid fa-users", resizable: true }, position: { width: 460, height: "auto", left: 590, top: 60 } };
  body(c) { return this.turns._whoHtml(c); }
  /* the plan's box (0.87.10): no redraw while the GM types in it; the one held back comes when the box is left */
  get _inGoal() { const a = this.element?.ownerDocument.activeElement; return a?.name === "partyGoal" && this.element.contains(a); }
  render(...args) { if (this.rendered && this._inGoal) { this._goalLater = true; return Promise.resolve(this); } return super.render(...args); }
  bind(root, c) { this.turns._bindWho(root, c); this.turns._bindYield(root, c);
    root.querySelector('input[name="partyGoal"]')?.addEventListener("focusout", () => setTimeout(() => { if (this._goalLater && !this._inGoal) { this._goalLater = false; if (this.rendered) this.render(); } }, 0)); }
}
export class TurnsApp extends Placed(foundry.applications.api.ApplicationV2) {
  static DEFAULT_OPTIONS = { id: "leb-turns", classes: ["leb-ui", "leb-fight", "leb-turns"], window: { title: "Monster Turns", icon: "fa-solid fa-list-check", resizable: true }, position: { width: 480, height: 500, left: 110, top: 60 } };
  get combat() { return sceneOf(game.combat)?.id === canvas.scene?.id ? game.combat : game.combats.find(c => sceneOf(c)?.id === canvas.scene?.id) ?? null; }
  get short() { return !this.combat; }
  async _renderHTML() {
    addStyle("leb-turns-style", STYLE);
    const c = this.combat; if (!c) return `<div class="leb-body"><p>No fight on this scene.</p><p class="hint">Add its creatures to Foundry's Combat Tracker, and their turns show here.</p></div><div class="leb-foot"><span class="leb-gap"></span><button type="button" class="bright" data-build><i class="fa-solid fa-hammer"></i> Build an encounter</button></div>`;
    const { standing, yieldBtn, cmds, sides } = this._info(c);
    const yieldCards = [...standing.values()].map(y => { const said = y.words ? `“${escW(y.words)}” (round ${y.round}${y.lang ? `, in ${esc(y.lang)}` : ""})` : null;   /* her own words are never read for markers */
      return pro(`<div class="leb-card leb-yc" data-ytoken="${esc(y.id)}"><p><b>${esc(y.name)}</b> has yielded: {they} {stands|stand} down, {takes|take} no hostile actions, and {their} turns pass on their own.</p><p class="hint">`, formsFor(c, y.id)) + (said ?? pro(`{They} gave {themself} up without words (round ${y.round}).`, formsFor(c, y.id))) + pro(`</p><p class="hint"><b>Accepted:</b> out of the fight, left on the map as a prisoner. <b>Fight on:</b> the party refuses; {they} {goes|go} back to {their} own mind ({fights|fight} or {runs|run}). If an enemy strikes {them} first, {they} {does|do} that anyway.</p><div class="leb-btns">${yieldBtn("accept")}${yieldBtn("fighton")}${yieldBtn("own")}</div></div>`, formsFor(c, y.id)); }).join("");
    const held = prisonerList(c), prisoners = held.length ? `<div class="leb-row leb-pris"><i class="fa-solid fa-link"></i><span class="leb-k">Prisoners</span><div>${held.map(p => `<div class="leb-line" data-ytoken="${esc(p.id)}"><span>${esc(p.name)} (round ${p.round})</span><button type="button" data-yield="back" title="${pro("{They} {joins|join} the fight again where {they} {stands|stand} and {rolls|roll} initiative.", formsFor(c, p.id))}"><i class="fa-solid fa-rotate-left"></i> Back in the fight</button></div>`).join("")}</div><span></span></div>` : "";
    const live = currentRequest(c), fin = !live ? finishedOf(c.getFlag(ID, "turns")?.requests ?? {}, c.round, c.combatant?.id) : null, r = live ?? fin, problem = runnerProblem();
    /* the API route (0.31.0): who listens for this fight's route; a waiting turn nobody listens for says so, with Wake Angel on the API route */
    const route = fightRoute(c), apiOn = apiLight(), chatOn = brainListening("chat"), ll = listenLine({ route, api: apiOn, chat: chatOn });
    const thinker = route === "off" ? null : whoGets({ route, kind: "turn", api: apiOn, chat: chatOn, handedOff: !!r?.handedOff, held: r?.thinker ?? null, now: clock() }), on = thinker === "api" ? apiOn : thinker === "chat" ? chatOn : false;
    const waitingPlan = r?.state === "requested" && !!r.packet && !r.gaveUp, ws = route === "api" ? apiWakeNow() : null, apiNote = route === "api" && !apiOn ? apiNoteNow() : "";
    const handed = r?.handedOff && r.state === "requested" && route !== "off" ? `<div class="leb-box leb-box-info">The API couldn't plan this turn (${esc(r.handedOff.reason)}): ${chatOn ? "handed to the chat." : "handed on, but no chat is listening."}</div>` : "";
    /* Wake Angel (review 5): on the API route whenever a turn waits and the API isn't the one thinking for it: the API isn't listening (a chat
       may have the turn meanwhile), or it handed this turn on; a press also gives a handed-on turn back to the API */
    /* 0.65.0 (the Darkmoon Vale game: "she kept having to wake up angel"): before offering Wake Angel for a quiet light, this page reads the beat
       from the server itself; while that runs, or when this page's own connection is the trouble (slow, dropped or just reconnected), the card
       says so instead, since the bridge is most likely fine */
    const quiet = waitingPlan && route === "api" && !apiOn && !r?.handedOff;
    if (quiet) readBeat(() => { if (this.rendered) this.render(); });
    const link = quiet ? apiLinkState() : null;
    const wakeFor = waitingPlan && route === "api" && (!apiOn || !!r?.handedOff) && !link;
    const wakeBtn = wakeFor ? `<button type="button" class="bright" data-do="wake" ${ws === "waking" ? "disabled" : ""} title="${r?.handedOff ? "Ask the API again for this turn" : "Ask the bridge to start listening through the API"}"><i class="fa-solid fa-sun"></i> Wake Angel</button>` : "";
    /* 0.50.0 (the Darkmoon Vale live fight): both plans refused hands the turn to her plainly, and Ask Angel again gives two more tries */
    const refusedAll = r?.state === "requested" && !!r.packet && !r.gaveUp && (r.tries ?? 0) >= MAX_TRIES;
    /* 0.50.0 (her wish, 7:32 PM): a ready plan nothing has run of, made by another model than the one picked now, can be asked for again */
    const rtok = r ? sceneOf(c)?.tokens.get(r.tokenId) : null, nowModel = rtok ? modelOf(rtok, c).model : null;
    const repick = r?.state === "ready" && untouched(r) && route === "api" && r.by?.by === "api" && !!nowModel && !!r.by?.model && r.by.model !== nowModel && !String(r.by.model).includes(`-${nowModel}-`);
    const againBtn = repick ? `<button type="button" data-do="askagain" title="Ask for a new plan from the model picked now"><i class="fa-solid fa-rotate-right"></i> Ask Angel again (${esc(modelName(nowModel))})</button>` : refusedAll && route !== "off" ? `<button type="button" class="${wakeBtn ? "" : "bright"}" data-do="askagain" title="Two more tries for Angel, told why the last plan was refused"><i class="fa-solid fa-rotate-right"></i> Ask Angel again</button>` : "";
    const refusedBox = !refusedAll ? "" : `<div class="leb-box leb-box-warn">${/couldn't (open|check)/.test(r.verdict ?? "") ? "Angel's plan for this turn couldn't be checked." : "Angel's plans for this turn were refused twice."}${route === "off" ? "" : " <b>Play it myself</b> to run the turn by hand, or <b>Ask Angel again</b> for two more tries."}</div>`;
    const noteBox = apiNote ? `<div class="leb-box leb-box-warn">${esc(apiNote)}</div>` : "";
    /* Angel off with a turn waiting (0.68.1): said once, right under the greyed buttons, and Play it myself is the main one */
    const alone = r?.state === "requested" && route === "off", offLine = alone ? `<p class="leb-alone">Angel is off for this fight: play it yourself, or pick who thinks under Who plays.</p>` : "";
    const deaf = !waitingPlan || alone ? "" : on ? (wakeFor ? `${noteBox}<p class="hint">The chat has this turn. Wake Angel to ${r?.handedOff && apiOn ? "ask the API again" : "bring the API back"}.</p>` : "")
      : link ? `${noteBox}<p class="leb-box leb-box-warn">${link === "checking" ? "Checking whether Angel is there…" : `Your connection to Foundry is ${link === "disconnected" ? "down" : link === "reconnected" ? "back after a drop" : "slow"}, so this page may be missing Angel's check-ins: the bridge is most likely fine. Give it a moment${link === "disconnected" ? "" : ", or reload this page (F5) if this stays"}. You can also play it yourself.`}</p>`
      : `${noteBox}${ws === "waking" ? `<p class="hint">Waking Angel…</p>` : ws === "silent" ? `<p class="leb-box leb-box-warn">Nothing answered: the bridge may not be running on the server PC. Play it yourself, or say “go” in the chat.</p>` : `<p class="leb-box leb-box-warn">${r?.handedOff && apiOn ? "No chat is listening. Wake Angel to ask the API again, play it yourself" : `Angel isn't listening. ${route === "api" ? "Wake Angel, play it yourself" : "Play it yourself"}`}, or say “go” in the chat.</p>`}`;
    /* the one place that says what Angel is doing (0.68.0), at the top right: her wish of 2026-11-24 that "Angel is thinking" stands out is the
       warning colour and weight there. No clock once both tries are refused: nobody is thinking any more (0.46.1). */
    const thinks = waitingPlan && on && r.tokenId && (r.tries ?? 0) < MAX_TRIES;
    /* text on a request uses labels (the thinker reads the same words); the GM gets names */
    const labels = c.getFlag(ID, "turns")?.labels ?? {}, nameOf = l => { const a = Object.entries(labels).find(([, v]) => v === l); return a ? sceneOf(c).tokens.get(a[0])?.name ?? null : null; };
    const named = t => plainSquares(String(t ?? "").replace(/\b[EM]\d{1,3}\b/g, l => nameOf(l) ?? l));   /* no map squares on the card (0.39.11) */
    const said = t => String(t ?? "").replace(/\b[EM]\d{1,3}\b/g, l => nameOf(l) ?? l);   /* a refusal or a note keeps its squares: she fixes a Change in squares (0.39.11 review 1) */
    const look = lookNow(c), lookAsked = look && !look.dismissed && look.state === "asked" && !lookEndWords(look) ? `The fight-start look: Angel is reading the fight from what the monsters perceive and may suggest changes to their minds until round 1 ends. Until then the stored profiles are used.${look.handedOff ? ` The API couldn't make it (${look.handedOff.reason}): it goes to a listening chat.` : ""}` : "";
    const angel = alone ? "" : (() => { const t = thinks ? sceneOf(c).tokens.get(r.tokenId) : null, m = thinks && thinker === "api" && t ? modelOf(t, c) : null;
      const by = m ? `${modelName(m.model)}${m.why ? `: ${m.why}` : ""}` : thinks && thinker === "chat" ? "In the chat" : ll.via ? `Through the ${ll.via}` : "", tip = [by, thinks && r.why ? "Asked again for this turn" : "", lookAsked].filter(Boolean).join(". ");
      const [cls, text] = thinks ? ["leb-warn", `Angel is thinking${Number.isFinite(r.since) ? `, <span data-since="${r.since}">${Math.max(0, Math.round((clock() - r.since) / 1000))}</span> s so far` : ""}`] : link ? ["leb-dim", "Checking on Angel"] : ll.on ? ["leb-ok", esc(ll.text)] : [route === "off" ? "leb-dim" : "leb-warn", esc(ll.text.replace(/\.$/, ""))];
      return `<div class="leb-angel ${cls}" title="${esc(tip)}"><i class="fa-solid fa-circle"></i> ${text}${lookAsked ? ` <i class="fa-solid fa-circle-info"></i>` : ""}</div>`; })();
    let editBar = "", ask = "", plan = "", rows = "", main = "", state = "", holdBtn = "", name = c.combatant?.token?.name ?? c.combatant?.name ?? "";
    const row = (icon, key, body, link = "") => `<div class="leb-row"><i class="fa-solid ${icon}"></i><span class="leb-k">${key}</span><div>${body}</div>${link || "<span></span>"}</div>`;
    const listed = a => a.map(o => `<div>${esc(o.name)}: ${esc(o.reaction)}${o.trigger ? ` <span class="leb-dim">· ${esc(o.trigger)}</span>` : ""}</div>`).join("");
    if (r) { const tok = sceneOf(c).tokens.get(r.tokenId), pos = r.pos ?? 0, n = r.steps?.length ?? 0, sees = seesWords(r.packet, nameOf); name = tok?.name ?? name;
      const words = { requested: alone || r.gaveUp ? "yours to play" : (r.tries ?? 0) >= MAX_TRIES ? /couldn't (open|check)/.test(r.verdict ?? "") ? "the plan couldn't be checked: yours to play" : "the plans were refused: yours to play" : r.why ? "waiting for a new plan" : "waiting for a plan", submitted: "checking the plan", ready: pos ? `${n - pos} ${n - pos === 1 ? "step" : "steps"} left` : idlePlan(r.steps) ? "nothing to do" : "ready", running: "carrying it out", held: "held", stopped: "stopped", saves: "waiting for saves", fled: "at the edge of the map", extending: "at the edge of the map", done: "done" }[r.state] ?? r.state;
      const edgeWords = r.state === "fled" ? r.extend ? `Asking ${esc(runnerName())} to extend the map ${r.extend}…` : `At the ${listWords(r.fled?.sides ?? [])} edge of the map: let {them} get away, or extend the map and let {them} keep {their} turn?` : r.state === "extending" ? "Extending the map… {they} {keeps|keep} {their} turn." : "";
      const strikeName = id => r.packet?.you?.strikes?.find(x => x.id === id)?.name ?? id, abilityName = id => r.packet?.you?.abilities?.find(x => x.id === id)?.name ?? id, spellName = id => r.packet?.you?.spells?.find(x => x.id === id)?.name ?? id;
      const done = (r.done ?? []).map(d => d.do === "strike" ? `${strikeName(d.item)} at ${nameOf(d.target) ?? d.target} (${d.result})` : isMove(d) ? `${WORD[d.do] ?? "Stride"} to square ${d.to?.[0]}, ${d.to?.[1]} (${d.result})` : d.do === "stand" ? `Stand (${d.result})` : d.do === "drop-prone" ? `Drop Prone (${d.result})` : d.do === "take-cover" ? `Take Cover (${d.result})` : d.do === "hide" ? `Hide (${d.result})` : d.do === "seek" ? `Seek (${d.result})` : d.do === "ability" ? `${abilityName(d.item)}${d.target ? ` at ${nameOf(d.target) ?? d.target}` : ""} (${named(d.result)})` : d.do === "spell" ? `${spellName(d.item)}${d.target ? ` at ${nameOf(d.target) ?? d.target}` : ""} (${named(d.result)})` : d.do).join(", ");
      /* an area also catches creatures the monster doesn't know of (and its allies, when it meant to): the GM sees them all */
      const also = s => { if (!s.area?.hits?.length) return "";
        const known = new Set((s.area.catches ?? []).map(l => Object.entries(labels).find(([, v]) => v === l)?.[0]).filter(Boolean));
        const rest = s.area.hits.filter(t => !known.has(t)).map(t => sceneOf(c).tokens.get(t)?.name).filter(Boolean);
        return rest.length ? ` Also in the area: ${listWords(rest)}.` : ""; };
      /* orders (0.28.0): on the leader's card, who would hear the order its plan still holds (her calls can change that before Do it); on a
         member's, this round's order as it heard it, or that it didn't and why */
      const stepToCome = (r.steps ?? []).find((s, i) => s.do === "order" && i >= pos && !r.log?.[i]?.given && !r.log?.[i]?.skipped) ?? null, orderToCome = !!stepToCome, oc = tok ? orderCard(c, tok.id, stepToCome?.order ?? null) : null;
      const orderLine = !oc ? "" : oc.leads ? (orderToCome && ["ready", "held", "stopped"].includes(r.state) ? this._hearHtml(oc.hearers) : "")
        : oc.heard ? `<p class="leb-mine"><b>Order heard</b> (round ${c.round}, from {their} leader): ${esc(oc.words)}.${oc.holds ? ` ${esc(oc.holds)}.` : ""}</p>`
        : `<p class="leb-mine"><b class="leb-warn">Didn't hear</b> this round's order (${esc(tok?.name ?? "it")} ${esc(oc.why ?? "didn't hear it")}): {they} {goes|go} on as before.</p>`;
      /* tier 3d (0.30.0): under a Command an Animal step its result, under a Point Out step what each ally learns (a wrong square for her eyes only) */
      const stepBox = (s, i) => { if (s.do === "command-animal") { const w = commandResult(c, r.id, i), deg = r.log?.[i]?.check?.degree; return w ? `<div class="leb-box ${deg >= 2 ? "leb-box-ok" : deg === 1 ? "leb-box-bad" : deg === 0 ? "leb-box-warn" : "leb-box-bad"}">${esc(w)}</div>` : ""; }
        if (s.do === "point-out") { const p = pointCard(c, r.id, i); return p ? `<div class="leb-box leb-box-info"><b>${esc(p.title)}</b>${p.lines.map(l => `<div>· ${esc(l.name)}: ${esc(l.text)}${l.gm ? ` <span class="leb-dim">(${esc(l.gm)})</span>` : ""}</div>`).join("")}</div>` : ""; }
        return ""; };
      const costTags = stepLabels(r.steps ?? [], r.spent, { reaction: !!r.reaction }), tag = i => costTags[i] ? `<b>${esc(costTags[i])}:</b> ` : "";   /* not `labels`: that name is the fight's label map above, which also() reads (0.33.1, review) */   /* R-1: by what each step costs */
      const planLabels = stepLabels(costed(r), r.spent, { reaction: !!r.reaction }), planTag = i => planLabels[i] ? `<b>${esc(planLabels[i])}:</b> ` : "";   /* the Change panel lists the plan's own steps (review 7) */
      const spentLine = (s, i) => { const rec = r.log?.[i] ?? {}; if (!(i < pos || rec.cast || rec.posted)) return ""; const w = leftWords(tok?.actor, s, r.packet); return w ? ` <span class="leb-left">(${esc(w)})</span>` : ""; };   /* 0.46.0: what it has left once one is spent */
      const steps = r.steps ? `<ul class="leb-steps">${r.steps.map((s, i) => `<li class="${i < pos ? "leb-done" : i === pos && !["requested", "done"].includes(r.state) ? "leb-next" : ""}">${i < pos ? `<i class="fa-solid fa-check leb-ok"></i>` : ""}${tag(i)}${esc(named(describeStep(s, formsFor(c, r.tokenId))) + also(s))}${spentLine(s, i)}${stepBox(s, i)}</li>`).join("")}</ul>` : "";
      /* the Change button (Rhea, 2026-11-09: "Note and step edits"): the steps still to come, each with what can be changed, and a note to Angel */
      const fp = planPrint(r), canChange = !changeProblem(r), pending = !!(r.ask || r.edit);
      /* a draft is for one plan as it stood: another plan, another step done, or an accepted change drops it; a refusal keeps it (she fixes and sends again) */
      if (this._draft?.fight === c.id && (this._draft.id !== r.id || this._draft.fp !== fp)) this._draft = null;   /* a look at another fight's map keeps it (0.67.2) */
      const editing = canChange && this._draft?.id === r.id;
      const choices = [...(r.packet?.perceived ?? []), ...(r.packet?.allies ?? [])].map(x => x?.label).filter((l, i, a) => l && a.indexOf(l) === i);
      const editPanel = editing ? `<div class="leb-edit"><h3 class="leb-sec">Change the plan from ${pos ? "here on" : "the start"}</h3>${(r.plan?.steps ?? []).slice(pos).map((raw, k) => { const e = this._draft.edits[k] ?? {}, parts = editableParts(raw), val = f => e[f] !== undefined ? e[f] : raw[f];
        const sel = f => `<select data-f="${f}">${choices.map(l => `<option value="${esc(l)}" ${val(f) === l ? "selected" : ""}>${esc(nameOf(l) ?? l)} (${esc(l)})</option>`).join("")}${choices.includes(val(f)) ? "" : `<option value="${esc(val(f))}" selected>${esc(val(f))}</option>`}</select>`;
        const sq = f => `<span>${f === "to" ? "Square" : f === "at" ? "From corner" : "Toward"} <input type="number" min="0" data-f="${f}" data-i="0" value="${val(f)?.[0] ?? ""}"> , <input type="number" min="0" data-f="${f}" data-i="1" value="${val(f)?.[1] ?? ""}"> <button type="button" data-pick="${f}" title="Click a square on the map"><i class="fa-solid fa-crosshairs"></i> Pick</button></span>`;
        const fields = parts.map(f => f === "target" || f === "after" || f === "foe" ? `<label>${f === "after" ? "After" : f === "foe" ? "Set on" : raw.do === "command-animal" ? "Animal" : "Target"} ${sel(f)}</label>` : f === "height" ? `<label>Height <input type="number" min="0" step="5" data-f="height" value="${val("height") ?? ""}"> ft</label>` : sq(f)).join("");
        return `<div class="leb-er${e.remove ? " leb-out" : ""}" data-k="${k}"><div class="leb-et">${planTag(pos + k)}${esc(named(describeStep(r.steps[pos + k] ?? raw, formsFor(c, r.tokenId))))}</div><div class="leb-ef"><label><input type="checkbox" data-f="remove" ${e.remove ? "checked" : ""}> Leave out</label>${e.remove ? "" : fields}</div></div>`; }).join("")}
        <h3 class="leb-sec">Or tell Angel what you want</h3><p><textarea data-f="note" maxlength="${NOTE_MAX}" aria-label="A note to Angel" placeholder="For the rest of this turn; names are fine">${esc(this._draft.note ?? "")}</textarea></p>
        ${this._draft.preview ? (() => { const p = this._draft.preview, bad = [...p.unknown.map(n => pro(`${n} isn't someone ${tok?.name ?? "this monster"} perceives: take the name out, or the note would tell {them} they're there.`, formsFor(c, tok?.id))), ...p.ambiguous.map(n => `${n} could mean more than one creature: use that creature's label (shown in the target lists).`)];
          return `<div class="leb-shown">${bad.length ? bad.map(w => `<p class="leb-warn">${esc(w)}</p>`).join("") : `<p class="leb-prev">Angel will get: “${esc(p.text)}”</p><div class="leb-btns"><button type="button" data-do="confirmnote"><i class="fa-solid fa-paper-plane"></i> Send this</button></div>`}</div>`; })() : ""}
        </div>` : "";
      if (editing) editBar = `<div class="leb-foot leb-editbar" data-request="${r.id}"><button type="button" data-do="cancel"><i class="fa-solid fa-xmark"></i> Cancel</button><span class="leb-gap"></span><button type="button" data-do="sendnote" ${String(this._draft.note ?? "").trim() ? `title="Angel plans again with your note"` : `disabled title="Write a note to Angel first, at the end of this list"`}><i class="fa-solid fa-paper-plane"></i> Send note to Angel</button><button type="button" class="bright" data-do="useedit" title="Change the steps as set above"><i class="fa-solid fa-check"></i> Use my changes</button></div>`;
      /* a save the player rolls from their row on the spell's card; the GM can roll it for them */
      const waiting = r.state === "saves" ? (r.log?.[pos]?.waiting ?? []).map(tid => { const t = sceneOf(c).tokens.get(tid), player = t?.actor?.hasPlayerOwner && game.users.some(u => !u.isGM && u.active && t.actor.testUserPermission(u, "OWNER"));
        return `<div class="leb-box leb-box-warn"><p>Waiting for ${esc(t?.name ?? "a creature")}'s save${player ? " (their row on the spell's card)" : ": it was rolled on the card and no result has come yet"}.</p><div class="leb-btns"><button type="button" class="${(r.log?.[pos]?.waiting ?? []).length === 1 ? "bright" : ""}" data-do="rollfor" data-for="${esc(tid)}"><i class="fa-solid fa-dice-d20"></i> Roll it for them</button></div></div>`; }).join("") : "";
      /* player reactions (0.20.0): who is asked, the GM's own (no player online, or a party member she plays) with React and Pass, and Continue */
      const reacting = rxHtml(r.react, c) + choiceHtml(r, tok?.name, on, !!tok?.getFlag(ID, "run") && !!tok?.getFlag(ID, "auto"));
      /* Ready (0.35.0, sample 4): while someone is readied each step waits for a Now!; once pressed, the turn waits for the readied action and Continue */
      const rdNow = readiedNow(c), readyBox = r.readied?.tokens?.length ? `<div class="leb-box leb-box-info">${escW(readiedWords(listWords(r.readied.names ?? []), r.readied.moved))} <button type="button" data-do="readycont" title="The readied action is done: the turn goes on"><i class="fa-solid fa-play"></i> Continue</button></div>`
        : ["ready", "running", "requested", "thinking", "held", "stopped"].includes(r.state) ? rdNow.map(x => `<div class="leb-box leb-box-warn">${escW(readyWords(x.name, x.trigger))}</div>`).join("") : "";
      /* reactions the module doesn't know: shown with their trigger, never asked (Rhea, 2026-11-09: prompted only for the right one) */
      const others = ["ready", "requested", "running"].includes(r.state) ? otherReactions(c, tok, r.steps?.length ? r.steps.slice(r.pos ?? 0) : null) : [];
      const b = mainButton(r, { thinking: thinks, editing, problem }), mine = alone || (r.state === "requested" && !!r.gaveUp), key = b.can ? mainKey() : "", note = fin ? (lastNote(c)?.note ?? "") : r.note, why = changeProblem(r, formsFor(c, r.tokenId));
      /* a stall (the runner's check, Rhea 2026-11-08): amber while the turn is still stuck at the point it was marked */
      const stalled = r.stall && r.stall.since === r.since && !alone ? `<p class="leb-box leb-box-warn"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(noteWords(stallWords(r.stall), b.can ? b.label : null))} ${route === "off" ? "Angel is off for this fight, so nobody has been asked to look into it: play it yourself, or pick who thinks under Who plays." : "Angel has been asked to look into it."}</p>` : "";   /* on route Off nobody gets the stall event (0.39.9; Rhea, 2026-11-18: make the line true there) */
      /* who planned it, and with which model; a pick the bridge didn't use (an older bridge sends Fable to Sonnet) says so */
      const pb = r.by?.by, pm = pb === "api" ? (r.by.model ?? null) : null, pick = tok && modelOf(tok, c).by === "gm" ? tok.getFlag(ID, "modelPick") : null, wrongModel = !!pick && !!pm && pm !== pick && !String(pm).includes(`-${pick}-`);
      state = `${pb === "api" || pb === "chat" ? `Angel's plan${pm ? ` (${modelName(pm)}${pick && !wrongModel ? ", your pick" : ""})` : pb === "chat" ? " (chat)" : ""}, ` : pb === "gm" ? "Your plan, " : r.plan ? "A plan, " : ""}${words}`; state = `${state[0].toUpperCase()}${state.slice(1)} · round ${r.round ?? c.round}`;
      /* 0.87.10: one press for the whole turn, for one that isn't on Auto; the step by step button stays under it */
      const whole = b.can && !mine && !editing && !r.reaction && pos < (r.steps?.length ?? 0) && !idlePlan(r.steps) && !tok?.getFlag(ID, "auto") && setting("acceptPlan");
      main = `<div class="leb-main" data-request="${r.id}" data-pos="${pos}">${whole ? `<button type="button" class="bright leb-accept" data-do="accept" title="${key ? `Key: ${esc(key)}. ` : ""}Plays every step and ends the turn"><i class="fa-solid fa-check-double"></i> Accept and play the turn${key ? `<kbd class="leb-key">${esc(key)}</kbd>` : ""}</button><button type="button" data-do="newplan" ${canChange && route !== "off" ? `title="Angel thinks again and makes another plan"` : `disabled title="${esc(why ?? "Nobody is thinking for this fight")}"`}><i class="fa-solid fa-rotate"></i> New plan</button>` : ""}<button type="button" class="${mine || editing || whole ? "" : "bright"}" data-do="doit" ${b.can ? `title="${key ? `Key: ${esc(key)}` : ""}"` : `disabled title="${esc(b.why)}"`}><i class="fa-solid ${b.busy ? "fa-spinner fa-spin" : b.done ? "fa-check" : "fa-play"}"></i> ${esc(b.label)}${key && !whole ? `<kbd class="leb-key">${esc(key)}</kbd>` : ""}</button>`
        + `<button type="button" data-do="change" class="${editing ? "leb-sel" : ""}" ${canChange && !editing ? `title="Change the plan, or tell Angel what you want"` : `disabled title="${esc(editing ? "The change is open below" : fin ? "The plan is done" : why ?? "")}"`}><i class="fa-solid fa-pen"></i> Change</button>`
        + `<button type="button" class="${mine ? "bright" : ""}" data-do="manual" ${fin ? `disabled title="The plan is done: the rest of the turn is yours"` : `title="Drop the plan: you play this turn and end it"`}><i class="fa-solid fa-user"></i> Play it myself</button></div>`;
      holdBtn = r.state === "running" ? `<span data-request="${r.id}"><button type="button" data-do="hold" title="Stop after the step that is running"><i class="fa-solid fa-pause"></i> Hold after this step</button></span>` : "";
      const bar = (html, kind = "warn") => `<div class="leb-box leb-box-${kind}">${html}</div>`;
      const askBtns = [wakeBtn, againBtn, r.state === "fled" ? (r.extend ? "" : (r.fled?.sides ?? []).filter(x => SIDES.includes(x)).map(x => { const no = extendProblem(sceneOf(c), x) ?? problem; return `<button type="button" data-do="extend" data-side="${x}" ${no ? `disabled title="${esc(no)}"` : ""}><i class="fa-solid fa-up-right-and-down-left-from-center"></i> Extend map ${x}</button>`; }).join("")) + (bandStillFighting(c, r.tokenId) ? `<button type="button" data-do="letgo" title="This monster leaves the fight. The next of the band to reach the edge asks again."><i class="fa-solid fa-person-running"></i> ${BAND_GO.one}</button><button type="button" data-do="letband" title="This monster leaves the fight, and so does every other member of the band that reaches the map's edge, without stopping."><i class="fa-solid fa-people-group"></i> ${BAND_GO.all}</button>` : `<button type="button" data-do="letgo"><i class="fa-solid fa-person-running"></i> Let them get away</button>`) : ""].join("");
      const cmd = cmds.get(r.tokenId);
      ask = [stalled, waiting, reacting, readyBox,
        r.changeVerdict && CHANGEABLE.includes(r.state) ? bar(esc(said(r.changeVerdict))) : "", refusedBox, r.verdict && !(alone && !refusedAll && !r.gaveUp) ? r.state === "requested" && ((r.tries ?? 0) > 0 || r.nudged) && (r.tries ?? 0) < MAX_TRIES && !r.gaveUp ? bar(`<span title="${esc(said(r.verdict))}">${(r.tries ?? 0) > 0 ? "That plan broke a rule, so Angel is making another." : "That plan left something out, so Angel is looking at it again."} <i class="fa-solid fa-circle-info"></i></span>`, "note") : bar(esc(said(alone ? r.verdict.replace(/\s*Play (?:the turn|it) yourself\.$/, "") : r.verdict))) : "", handed, deaf,
        game.paused && tok?.getFlag(ID, "auto") && ["ready", "running", "done"].includes(r.state) ? bar("The game is paused: Auto waits until you unpause.") : "",
        note ? bar(esc(noteWords(said(note), b.can ? b.label : null)), "note") : "",
        edgeWords ? bar(edgeWords) : "", r.state === "fled" ? (r.fled?.sides ?? []).map(x => extendProblem(sceneOf(c), x)).filter(Boolean).map(w => bar(esc(w))).join("") : "",
        pending ? bar(`Your ${r.ask ? "note" : "change"} is on its way to ${esc(runnerName())}. <button type="button" data-do="cancelchange" style="width:auto"><i class="fa-solid fa-xmark"></i> Cancel it</button>`) : "",
        askBtns ? `<div class="leb-btns">${askBtns}</div>` : ""].filter(Boolean).join("");
      if (ask) ask = `<div class="leb-ask" data-request="${r.id}">${ask}</div>`;
      plan = `<div class="leb-plan" data-request="${r.id}">${r.why && !fin ? `<p>${esc(named(describeChanges(r.why, nameOf, tok?.name ?? "It", formsFor(c, r.tokenId))))}</p>` : ""}${done ? `<p><i class="fa-solid fa-check leb-ok"></i> <b>Done before this plan:</b> ${esc(plainSquares(done))}.</p>` : ""}`
        + `${wrongModel ? `<p class="leb-mine">You picked ${esc(MODEL_WORDS[pick] ?? pick)}, but the bridge used ${esc(modelName(pm))}.</p>` : ""}${r.mindHeld?.length ? bar(`Left out of what Angel was told about {their} mind: ${esc(r.mindHeld.map(k => LINE_LABEL[k] ?? HELD_LABEL[k.replace(/^band\./, "")] ?? k).join(", "))} (a name there is someone {they} {doesn't|don't} perceive, or fits more than one {they} {does|do}). Monster Minds shows the line.`) : ""}`
        + `${cmd?.isTurn && cmd.degree >= 2 ? bar(`Commanded by ${esc(cmd.by)}: <b>${esc(cmd.words)}</b>. {They} {obeys|obey}: this turn goes to that.`, "ok") : cmd?.isTurn && cmd.angel ? bar(`{Their} handler's command critically failed (${esc(cmd.by)}, Nature ${cmd.total} vs Will DC ${cmd.dc}): Angel plans something else for {them}, not “${esc(cmd.words)}”.`) : ""}`
        + `${r.plan?.reason && (r.steps || r.state !== "requested") ? `<p class="leb-why">${esc(named(r.plan.reason))}</p>` : ""}${editing ? editPanel : steps}${thinks && !r.steps ? `<p class="hint">The plan appears here.</p>` : ""}${orderLine}</div>`;
      rows = `${sees ? row("fa-eye", "Sees", esc(sees)) : ""}`;
      const mineToo = monsterReactionsLeft(c); if (mineToo.length) rows += row("fa-bolt", "Monster reactions", `<div title="The module doesn't carry these out: you do, when their moment comes">${listed(mineToo)}</div>`);
      if (others.length) rows += row("fa-hand", "Players not asked", `<div title="Players' reactions the module doesn't know, so it asks nobody about them: they have to say so themselves">${listed(others)}</div>`);
      const turn = t => pro(t, formsFor(c, r.tokenId)); ask = turn(ask); plan = turn(plan); rows = turn(rows); main = turn(main); }   /* all of this is about this creature: its markers become its own pronoun (0.30.1) */
    else { const mineToo = c.started ? monsterReactionsLeft(c) : []; if (mineToo.length) rows += row("fa-bolt", "Monster reactions", `<div title="The module doesn't carry these out: you do, when their moment comes">${listed(mineToo)}</div>`);
      /* whose turn it is when there is no plan: only a turn that is really the GM's says so */
      const up = c.combatant?.token, who = c.combatant && playerChar(c.combatant.actor) && ownerOnline(c.combatant.actor), id = up?.id, cmd = id && cmds.get(id)?.isTurn ? cmds.get(id) : null;
      /* Angel's to start: ticked, one she can run, not taken with Play it myself, and not a character of the party who is down (its recovery check is the GM's) */
      const angels = up && up.getFlag(ID, "run") && runnable(up) && !(cmd && (cmd.degree === 1 || (cmd.degree < 1 && !cmd.angel))) && !tookTurn(c.getFlag(ID, "turns")?.requests, c.round, c.combatant.id) && !((partyMember(up.actor) || playerChar(up.actor)) && isDown(up.actor));
      const [words, why] = !c.started ? ["", "The fight hasn't started."] : !c.combatant ? ["Nobody's turn", "Nobody's turn is up."] : who ? ["A player's turn", "It's a player's turn."]
        : standing.has(id) ? ["Yielded", "This turn passes by itself."] : cmd?.degree === 1 && !cmd.own ? ["Passes by itself", "This turn passes by itself."]
        : angels && monsterDown(up.actor) ? ["Passes by itself", "This turn passes by itself."] : angels && route !== "off" ? ["Waiting for Angel", "Angel hasn't started this turn yet."] : ["Yours to play", "You play this turn: End turn is at the foot."];
      const b = mainButton(null, { idle: why }); state = words && `${words} · round ${c.round}`; if (!c.started) name = "Not started yet";
      const toRoll = unrolled(c).length;
      main = toRoll ? `<div class="leb-main"><button type="button" class="bright leb-accept" data-rollall title="${toRoll} without initiative. Nobody gets a window"><i class="fa-solid fa-dice-d20"></i> Roll everyone's initiative</button></div>` : `<div class="leb-main"><button type="button" class="bright" disabled title="${esc(b.why)}"><i class="fa-solid fa-play"></i> ${esc(b.label)}</button><button type="button" disabled title="${esc(b.why)}"><i class="fa-solid fa-pen"></i> Change</button><button type="button" disabled title="${esc(b.why)}"><i class="fa-solid fa-user"></i> Play it myself</button></div>`;
      const left = lastNote(c), whose = left && c.combatants.get(left.combatantId)?.name; if (left) ask = `<div class="leb-ask"><div class="leb-box leb-box-note">${whose ? `<b>${esc(whose)}'s turn:</b> ` : ""}${esc(noteWords(said(left.note), null))}</div></div>`; }
    /* monsters' reactions on players' turns (0.21.0): each offer with Do it and Skip, the reason when the module isn't sure, and what came of it until
       the turn moves on */
    const reqs = Object.entries(c.getFlag(ID, "turns")?.requests ?? {}).filter(([, x]) => x?.reaction && !x.skipped && !x.lapsed && (x.state !== "done" || (x.note && x.round === c.round && x.turnOf === c.combatant?.id)));
    /* one filled button a window (0.68.1): a reaction's Do it is the main one only while nothing else is */
    const lit = (main + ask + editBar).match(/<button[^>]*class="bright"[^>]*>/g)?.some(b => !/ disabled[ >]/.test(b));
    const soloReact = !lit && !problem && reqs.filter(([, x]) => x.state === "ready" && !x.go).length === 1;
    const mreact = reqs.map(([id, x]) => { const m = sceneOf(c).tokens.get(x.tokenId), t = sceneOf(c).tokens.get(x.reaction.by), hand = x.reaction.hand, line = hand ? handLine({ monster: m?.name, hand, name: x.reaction.name, target: t?.name }) : offerWords({ monster: m?.name, target: t?.name, strike: x.reaction.strike, kind: x.reaction.kind, sure: x.reaction.sure, why: x.reaction.why, falling: x.reaction.falling, gone: x.reaction.gone, none: !!x.reaction.falling && !x.reaction.by, rider: x.reaction.rider, took: x.reaction.took, byHand: x.reaction.byHand, own: x.reaction.own, does: x.reaction.does, moves: x.reaction.moves, stepTo: x.reaction.stepTo });
      const waitsAuto = x.state === "ready" && x.reaction.auto && !x.go;
      const ask = x.state === "ready" && !x.go && x.reaction.ask ? `<p><i class="fa-solid fa-shoe-prints"></i> Asking ${esc(x.reaction.ask.who ?? "the player")}: ${esc(({ 2: "two", 3: "three" })[x.reaction.ask.n] ?? x.reaction.ask.n)} Steps, or a Stride? Do it and Skip are still yours.</p>` : "";
      const body = x.state === "done" ? "" : hand ? (x.state === "ready" ? `<p>${esc(x.go ? "Applying the damage…" : x.reaction.words ?? "")}</p>` : "") : ask ? ask : x.state === "running" ? pro(`<p><i class="fa-solid fa-bolt"></i> Making {their} ${esc(x.reaction.falling ?? x.reaction.own ?? x.reaction.byHand ?? "Reactive Strike")}…</p>`, formsFor(c, x.tokenId)) : x.go ? `<p>Asking ${esc(runnerName())} to make it…</p>` : waitsAuto ? pro(`<p>${game.paused ? "The game is paused: {they} {reacts|react} when you unpause." : "{They} {takes|take} it by {themself} (Auto)."}</p>`, formsFor(c, x.tokenId)) : "";
      const btns = x.state === "ready" && !x.go ? `<div class="leb-btns"><button type="button" class="${soloReact ? "bright" : ""}" data-do="reactdo" ${problem ? `disabled title="${esc(problem)}"` : ""}><i class="fa-solid fa-bolt"></i> ${hand ? "Apply the damage" : "Do it"}</button><button type="button" data-do="${hand ? "handpast" : "reactskip"}"><i class="fa-solid fa-xmark"></i> ${hand ? "Use the card's buttons" : "Skip"}</button></div>` : "";
      return `<div class="leb-card leb-mreact" data-request="${id}"><p><b>${hand ? "Reactions to your blow" : "Reaction"}</b>: ${esc(pro(line, formsFor(c, x.tokenId)))}</p>${body}${rxHtml(x.react, c)}${pro(choiceHtml(x, m?.name, on, !!m?.getFlag(ID, "run") && !!m?.getFlag(ID, "auto")), formsFor(c, x.tokenId))}${x.note ? `<div class="leb-box leb-box-note">${esc(x.note)}</div>` : ""}${btns}</div>`; }).join("");
    /* fight memory (0.25.0): one line with the counts; Open shows this creature's notebook and everyone else's under it, to read and correct */
    const curTok = r?.tokenId ?? (c.started ? tidOf(c.combatant) : null), count = id => { const nb = id ? notebookOf(c, id) : null; return nb ? nb.remembers.length + nb.allies.length : null; }, notes = k => `${k} note${k === 1 ? "" : "s"}`;
    const books = c.started ? c.combatants.filter(x => x.token && count(x.token.id) !== null) : [], own = count(curTok), rest = books.filter(x => x.token.id !== curTok), restN = rest.reduce((a, x) => a + count(x.token.id), 0);
    if (books.length) { rows += row("fa-book-open", "Remembers", [own === null ? "" : own ? notes(own) : "Nothing yet", rest.length ? `others: ${restN ? notes(restN) : "nothing yet"}` : ""].filter(Boolean).join(" · "), `<a data-nbs>${this._nbShown ? "Hide" : "Open"}</a>`);
      if (this._nbShown) rows += `<div class="leb-nbs">${own === null ? "" : this._nbHtml(c, curTok, nameOf, sceneOf(c)?.tokens.get(curTok)?.name ?? null, "knows and remembers")}${rest.map(x => this._nbHtml(c, x.token.id, nameOf, x.token.name)).join("")}</div>`; }
    const pr = partyReactors(c); if (pr.length) { const ready = pr.filter(x => x.ready).length, line = row("fa-shield-halved", "Party reactions", `${pr.filter(x => x.used).length} of ${pr.length} used this round${ready ? ` · ${ready} readied` : ""}`, `<a data-party>${this._party?.rendered ? "Shown" : "Open"}</a>`); rows = rows.includes('fa-book-open') ? rows.replace('<div class="leb-row"><i class="fa-solid fa-book-open">', () => `${line}<div class="leb-row"><i class="fa-solid fa-book-open">`) : rows + line; }
    /* a failed command on the animal's own turn (0.30.0, her sample): a failure passes by itself, with Play it myself; a critical failure waits
       for her with Play it myself and Let Angel plan it */
    const cmdCards = [...cmds.values()].filter(x => x.isTurn && x.degree < 2 && !(x.angel && live)).map(x => { const btn = (k, icon, text, title, first) => `<button type="button" data-cmd="${k}" title="${title}"><i class="fa-solid ${icon}"></i> ${text}</button>`;
      const body = x.degree === 1 ? `<div class="leb-box leb-box-bad">${pro("{Their}", formsFor(c, x.id))} handler's command failed last turn (${esc(x.by)}, Nature ${x.total} vs Will DC ${x.dc}): ${pro("{they} {does|do}", formsFor(c, x.id))} nothing this turn.</div>${x.own ? `<p class="hint">Yours to play: the module doesn't pass this turn. End it yourself.</p>` : `<p class="hint">The module passes this turn by itself in 2 seconds (waiting while the game is paused). Nothing is asked of Angel.</p><div class="leb-btns">${btn("own", "fa-hand", "Play it myself", "The module doesn't pass this turn: you play it and end it.")}</div>`}`
        : `<div class="leb-box leb-box-warn">${pro("{Their}", formsFor(c, x.id))} handler's command critically failed (${esc(x.by)}, Nature ${x.total} vs Will DC ${x.dc}): ${pro("{they} {does|do}", formsFor(c, x.id))} something else this turn, <b>your choice</b>.${x.own || x.angel ? "" : " Angel doesn't plan it, and the turn waits for you."}</div>${x.own ? `<p class="hint">Yours to play. End ${pro("{their}", formsFor(c, x.id))} turn yourself.</p>` : x.angel ? `<p class="hint">Angel is asked to plan something else for ${pro("{them}", formsFor(c, x.id))}.</p>` : `<div class="leb-btns">${btn("own", "fa-hand", "Play it myself", "You play this turn and end it.", true)}${btn("angel", "fa-wand-magic-sparkles", "Let Angel plan it", pro("Angel plans what {they} {does|do} instead of the command ({their} Angel tick goes on).", formsFor(c, x.id)))}</div>`}`;
      return `<div class="leb-card leb-cc" data-ctoken="${esc(x.id)}"><p><b>${esc(x.name)}</b> <span class="leb-dim">round ${c.round}</span></p>${body}</div>`; }).join("");
    const sideCards = [...sides.values()].filter(x => x.lines).map(x => `<div class="leb-card leb-sc"><p><b>${esc(x.name)}</b> changed sides in round ${x.changed}</p><div class="leb-box leb-box-info">${x.lines.map(l => `<div>${esc(l)}</div>`).join("")}</div></div>`).join("");
    /* escaped monsters (Rhea, 2026-11-08): hidden on this scene, out of the fight; Bring back shows the token where it stands now and rolls initiative */
    const gone = escapedList(c), escaped = gone.length ? `<div class="leb-row leb-esc"><i class="fa-solid fa-person-running"></i><span class="leb-k">Escaped</span><div>${gone.map(e => `<div class="leb-line" data-token="${esc(e.id)}"><span>${esc(e.name)} (round ${e.round}${e.xp != null ? `, ${e.xp} XP not earned` : ""})</span><button type="button" data-do="bringback"><i class="fa-solid fa-rotate-left"></i> Bring back</button></div>`).join("")}</div><span></span></div>` : "";
    /* the bar at the foot never scrolls and End turn never moves (0.68.0); it is the bright one only once the plan is done */
    const et = endTurnState(c), endBtn = `<button type="button" class="${fin && et.can && !soloReact ? "bright" : ""}" data-end ${et.can ? "" : "disabled"} title="${esc(et.can ? (et.left ? `${et.left} step${et.left === 1 ? "" : "s"} left: you are asked first` : "End this turn: the next creature is up") : et.why)}"><i class="fa-solid fa-flag"></i> End turn</button>`;
    const can = c.combatants.filter(x => x.token && runnable(x.token)), ang = can.filter(x => x.token.getFlag(ID, "run")), pcs = ang.filter(x => partyMember(x.actor) || playerChar(x.actor)).map(x => x.token.name);
    const whoTip = `Angel plays ${ang.length} of ${can.length}${pcs.length ? `, including ${listWords(pcs)}` : ""}. Thinks by: ${ROUTE_WORDS[route]}. ${fleeAllowed(c) ? "Monsters may flee." : "Monsters don't flee in this fight."}`;
    const foot = `<div class="leb-foot"><button type="button" data-who title="${esc(whoTip)}"><i class="fa-solid fa-users"></i> Who plays · ${ang.length} of ${can.length}</button><button type="button" data-do="history" title="What every monster was told, planned and did"><i class="fa-solid fa-clock-rotate-left"></i> History</button><span class="leb-gap"></span>${endBtn}</div>`;
    const below = `${escaped}${prisoners}`;
    return `<div class="leb-top"><div class="leb-headline"><span class="leb-name" title="${escW(name)}">${escW(name)}</span>${angel}</div><div class="leb-stateline"><span class="leb-state leb-dim" title="${esc(state)}">${esc(state)}</span>${holdBtn}</div>${main}${offLine}</div>`
      + `<div class="leb-body" data-turn="${esc(r?.id ?? c.combatant?.id ?? "")}" data-tok="${esc(curTok ?? "")}">${problem ? `<div class="leb-box leb-box-warn">${esc(problem)}</div>` : ""}${mreact}${this._lookCard(c)}${yieldCards}${cmdCards}${this._owedBox(c, r)}${ask}${plan}${this._speakBox(c)}${this._orderBox(c)}${sideCards}<div class="leb-rows">${rows}${below}</div>${applySetting() ? "" : `<p class="hint">Damage is rolled, not applied: use the card's Damage button.</p>`}</div>${editBar}${foot}`;
  }
  /** What the rows of both windows need to know of the fight: who stands down, whose orders an animal follows, who changed sides. */
  _info(c) {
    /* yielding (0.29.0, Rhea's R3-7): a monster that stands down has Accepted and Fight on where its ticks were, and a card of its own */
    const standing = new Map(yieldedList(c).map(y => [y.id, y]));
    const yieldBtn = k => k === "accept" ? `<button type="button" data-yield="accept" title="{They} {is|are} a prisoner: out of the fight, left on the map."><i class="fa-solid fa-check"></i> Accepted</button>` : k === "fighton" ? `<button type="button" data-yield="fighton" title="The party refuses: {they} {goes|go} back to {their} own mind, and {doesn't|don't} yield again in this fight."><i class="fa-solid fa-hand-fist"></i> Fight on</button>` : `<button type="button" data-yield="own" title="{Their} yield is set aside and {their} Angel tick goes: you play {them}."><i class="fa-solid fa-user"></i> Play it myself</button>`;
    /* tier 3d (0.30.0): a commanded animal's tag, a side-changer's tag ("(party)" when it fights for the party now, its ticks kept) */
    const cmds = new Map(commandList(c).map(x => [x.id, x])), sides = new Map(sideList(c).map(x => [x.id, x]));
    const tagOf = id => `${cmds.get(id)?.tag ? ` <span class="leb-tag leb-tag-${cmds.get(id).tag.kind}">${esc(cmds.get(id).tag.text)}</span>` : ""}${sides.get(id)?.tag ? ` <span class="leb-tag leb-tag-${sides.get(id).tag.kind}">${esc(sides.get(id).tag.text)}</span>` : ""}`;
    return { standing, yieldBtn, cmds, sides, tagOf };
  }
  /** Who plays: "Monsters may flee" first (her per-fight tick, 2026-12-04), who thinks, then the turn order. */
  _whoHtml(c) {
    const route = fightRoute(c), i = this._info(c);
    return `<div class="standard-form leb-fields"><div class="form-group"><label for="leb-flee">Monsters may flee</label><div class="form-fields"><input type="checkbox" id="leb-flee" name="flee" ${fleeAllowed(c) ? "checked" : ""}></div><p class="hint">Unticked: they fight on, but may still yield.</p></div>`
      + `<div class="form-group"><label for="leb-route">Thinks by</label><div class="form-fields"><select id="leb-route" name="route">${ROUTES.map(k => `<option value="${k}" ${k === route ? "selected" : ""}>${ROUTE_WORDS[k]}</option>`).join("")}</select></div><p class="hint">If the API can't plan a turn, it goes to a listening chat, then to you.</p></div>${c.combatants.some(x => x.token && (partyMember(x.actor) || playerChar(x.actor)) && x.token.getFlag(ID, "run")) ? `<div class="form-group"><label for="leb-goal">The party's plan</label><div class="form-fields"><input type="text" id="leb-goal" name="partyGoal" maxlength="200" placeholder="Go down the stairs together" value="${esc(partyGoal(c))}"></div><p class="hint">For the heroes Angel plays, in this fight. With no foe in sight they keep up with the others anyway.</p>${partyGoalUnclear(c).length ? `<p class="hint"><b>Angel can't use this plan yet:</b> ${esc(partyGoalUnclear(c).join(" and "))} could be more than one hero. Write the whole name.</p>` : ""}</div>` : ""}</div>`
      + this._orderHtml(c, i);
  }
  /** The turn order (0.40.0, F-2 and F-4; her samples 3 and 4): everyone in the fight in turn order, the current one lit, the fallen struck
      through; small Angel and Auto ticks on every row Angel can play, and on the API route a Model list on each row Angel plays (her pick in
      gold, the rule's pick plain); a player's character is greyed with no ticks while that player is logged in, and tagged "player away" with
      ticks while not; "back" once its player returns. The group ticks sit below, "All monsters" first. */
  _orderHtml(c, { standing, tagOf, yieldBtn, sides }) {
    const api = fightRoute(c) === "api", cur = c.started ? c.combatant?.id : null;
    const box = (g, k, title) => `<input type="checkbox" name="${k}" data-state="${g[k]}" title="${title}" ${g[k] === "all" ? "checked" : ""}>`;
    const modelSel = t => { const m = modelOf(t, c), mine = m.by === "gm";
      return `<select class="leb-msel${mine ? " leb-pick" : ""}" data-model title="${esc(mine ? `Your pick ✎ · the rule would choose ${modelName(m.rule)}: choose that to go back to the rule` : pro(`The rule's pick${m.why ? `: ${m.why}` : ""}`, formsFor(c, t.id)))}">${MODELS.map(k => `<option value="${k}" ${k === m.model ? "selected" : ""}>${MODEL_WORDS[k]}${k === m.model && mine ? " ✎" : ""}</option>`).join("")}</select>`; };
    const tagsFor = (x, t) => { const out = [];
      if (playerChar(x.actor)) { const back = ownerOnline(x.actor) ? t.getFlag(ID, "back") : null;   /* a "back" the runner never saw cleared (a relaunch) reads as away */
        if (back) out.push(`<span class="leb-tag leb-tag-ok" title="${esc(back.pending ? "Their player is back: Angel finishes this turn, then it's theirs" : "Their player is back and plays them")}">back</span>`);
        else if (!ownerOnline(x.actor)) out.push(`<span class="leb-tag leb-tag-away" title="Nobody who plays this character is logged in: Angel can play them">player away</span>`);
        else out.push(`<span class="leb-tag leb-tag-away" title="Their player is logged in and plays them">player</span>`); }
      else if (partyMember(x.actor) || sides.get(t.id)?.party) out.push(`<span class="leb-tag leb-tag-party">party</span>`);
      return (out.length ? ` ${out.join(" ")}` : "") + tagOf(t.id); };
    const list = c.combatants.contents ?? [...c.combatants];
    const turnOrder = c.turns?.length ? c.turns : list;
    const rowOf = x => { const t = x.token; if (!t) return "";
      const cls = ["leb-o", cur === x.id ? "leb-now" : "", isDown(t.actor) || x.defeated ? "leb-gone" : ""].filter(Boolean).join(" ");
      if (standing.has(t.id)) return `<div class="${cls} leb-y" data-ytoken="${t.id}"><span>${esc(t.name)} <span class="leb-dim">· yielded, round ${standing.get(t.id).round}</span></span>${pro(yieldBtn("accept") + yieldBtn("fighton"), formsFor(c, t.id))}</div>`;
      if (!runnable(t)) { const owned = sides.get(t.id)?.owned, pc = playerChar(x.actor);
        return `<div class="${cls}${owned || pc ? " leb-pl" : ""}"><span>${esc(t.name)}${tagsFor(x, t)}</span></div>`; }
      const run = !!t.getFlag(ID, "run");
      return `<div class="${cls}" data-token="${t.id}"><span>${esc(t.name)}${tagsFor(x, t)}</span><input type="checkbox" name="run" title="Angel plays ${esc(t.name)}" ${run ? "checked" : ""}><input type="checkbox" name="auto" title="Acts without waiting for your press" ${t.getFlag(ID, "auto") ? "checked" : ""}>${api ? (run ? modelSel(t) : "<span></span>") : ""}</div>`; };
    const sets = tickGroups(tickRows(c)), groups = (sets.length ? `<div class="leb-o leb-grp1 leb-several"><span>Set several at once</span></div>` : "") + sets.map(g => `<div class="leb-o leb-grp" data-group="${esc(g.key)}" data-ids="${g.ids.join(",")}"><span>${/^All /.test(g.label) ? "" : "Every "}${esc(g.label)} (${g.ids.length})</span>${box(g, "run", "Angel plays all of these")}${box(g, "auto", "All of these act without waiting for your press")}${api ? "<span></span>" : ""}</div>`).join("");
    const head = `<div class="leb-o leb-oh2"><span>Turn order</span><span class="leb-c">Angel</span><span class="leb-c">Auto</span>${api ? "<span>Model</span>" : ""}</div>`;
    return `<div class="leb-order${api ? " leb-m" : ""}">${head}${turnOrder.map(rowOf).join("")}${groups}</div><p class="hint">Tick Angel and she plans its turns. Tick Auto and it acts without waiting for your press.</p>`;
  }
  /** The Remembers fold-out for one creature (Rhea, 2026-11-11): what is sent to Angel, what it perceived and makes nothing of (greyed), her own
      lines, a cross on every line and a box to add one. The GM reads names beside the labels; what is stored and sent holds labels only. */
  _nbHtml(c, tokenId, nameOf, title = null, verb = "remembers") {
    const nb = notebookOf(c, tokenId); if (!nb) return ""; const f = formsFor(c, tokenId);   /* its own pronoun (0.30.1) */
    const named = t => String(t ?? "").replace(/\b[EM]\d{1,3}\b/g, l => nameOf(l) ? `${nameOf(l)} (${l})` : l), count = nb.remembers.length + nb.allies.length;
    const cross = x => `<button type="button" data-nbdo="cross" data-keys="${esc(x.keys.join(","))}" title="Cross this out: it is no longer sent to Angel"><i class="fa-solid fa-xmark"></i></button>`;
    const li = (x, cls = "") => `<li class="${cls}"><span class="leb-lt">${esc(named(x.text))}${x.sure === false ? " (unsure)" : ""}${x.by === "gm" ? ` <span class="leb-mine">yours</span>` : ""}</span>${cross(x)}</li>`;
    const sent = nb.remembers.map(x => li(x)).join(""), deeds = nb.allies.map(x => li(x)).join(""), grey = nb.unused.map(x => li(x, "leb-grey")).join("");
    const gone = nb.crossed.map(x => `<li class="leb-x"><span class="leb-lt">${esc(named(x.text))}${x.by === "gm" ? ` <span class="leb-mine">yours</span>` : ""}</span><button type="button" data-nbdo="back" data-keys="${esc(x.keys.join(","))}" title="Put it back"><i class="fa-solid fa-rotate-left"></i></button></li>`).join("");
    const draft = this._nbDraft?.[tokenId] ?? "", prev = this._nbPrev?.[tokenId];
    const warn = prev ? [...prev.unknown.map(n => `${n}${pro(" isn't someone {they} {has|have} perceived in this fight: take the name out, or the line would tell {them} they're there.", f)}`), ...prev.ambiguous.map(n => `${n} could mean more than one creature: use its label (E2, M3…).`)].map(w => `<p class="leb-warn">${esc(w)}</p>`).join("") : "";
    return `<details class="leb-nb" data-nb="${esc(tokenId)}" ${this._nbOpen?.has(tokenId) ? "open" : ""}><summary>${title ? `${esc(title)} ${esc(verb)}` : verb[0].toUpperCase() + verb.slice(1)} (${count})</summary>
      <p class="leb-mine">Mind: ${esc(MINDS[nb.mind]?.label ?? nb.mind)}.${nb.rung === 0 ? pro(" Mindless: {they} {makes|make} nothing of any of this, and nothing here is sent.", f) : ""}</p>
      ${sent ? `<ul>${sent}</ul>` : nb.rung > 0 ? `<p class="leb-mine">Nothing yet.</p>` : ""}
      ${deeds ? `<p class="leb-mine">${pro("{Their} allies, since {their} last turn:", f)}</p><ul>${deeds}</ul>` : ""}${nb.side ? `<p class="leb-mine">${esc(nb.side)}</p>` : ""}
      ${grey ? `<p class="leb-mine">Saw it, makes nothing of it:</p><ul>${grey}</ul>` : ""}${gone ? `<p class="leb-mine">Crossed out:</p><ul>${gone}</ul>` : ""}
      <div class="leb-nbadd"><input type="text" data-nbadd maxlength="${GM_LINE_MAX}" placeholder="Add a line of your own (names are fine)" value="${esc(draft)}"><button type="button" data-nbdo="add"><i class="fa-solid fa-plus"></i> Add</button></div>${warn}</details>`;
  }
  /** Who would hear this round's order, each with her own call ("for what the module can't know": a tick lasts the round). */
  _hearHtml(h) {
    const rows = h.list.filter(x => x.listens || x.called).map(x => `<label class="leb-hr" title="${pro("Ticked: {they} {doesn't|don't} get this round's order.", formsFor(this.combat, x.id))} Your own tick or untick lasts this round."><span class="${x.hears ? "leb-yes" : "leb-no"}">${x.hears ? "✓" : "✗"}</span><span>${esc(x.name)} ${x.hears ? "hears it" : esc(x.why ?? "doesn't hear it")}${x.unseen?.length ? ` <span class="leb-mine">· hasn't seen ${esc(listWords(x.unseen))} yet, so it learns ${x.unseen.length === 1 ? "it is" : "they are"} there, not where</span>` : ""}</span><span class="leb-mine"><input type="checkbox" data-hear="${esc(x.id)}" ${x.hears ? "" : "checked"}> can't hear</span></label>`).join("");
    return `<div class="leb-hear">${rows || `<p class="hint">Nobody in {their} band is left to follow an order.</p>`}${h.canTest ? "" : `<p class="hint">Open the fight's map on this page to see who is out of earshot.</p>`}</div>`;
  }
  /** The Give orders box (Rhea, R3-5; the sample she approved on 2026-11-11): on the card whenever the creature whose turn it is leads a band and
      isn't ticked for Angel. Three quick buttons and "Something else…" for one kind's job (or the goal) in her own words; one sentence said
      aloud for the chat and the History; who hears it, with her calls; one order a round. The draft is this browser's until she gives it. */
  _orderBox(c) {
    const cur = c.started ? c.combatant?.token : null; if (!cur || !runnable(cur)) return "";
    if (cur.getFlag(ID, "run") && !tookTurn(c.getFlag(ID, "turns")?.requests, c.round, c.combatant?.id)) return "";   /* ticked for Angel: only once she has taken this turn with Play it myself (review 12) */
    if (!this._order || this._order.fight !== c.id || this._order.token !== cur.id || this._order.round !== c.round) this._order = { fight: c.id, token: cur.id, round: c.round, mode: null, targetId: "", at: null, job: "", text: "", say: "" };
    const d = this._order, p = orderPreview(c, cur.id, d.mode === "other" && d.text.trim() ? { text: d.text } : d.mode === "on" && d.targetId ? { targetId: d.targetId } : null); if (!p) return "";
    if (d.job && !p.jobs.some(j => j.id === d.job)) d.job = "";   /* a kind no longer offered (nobody left in it to take an order) */
    const labels = c.getFlag(ID, "turns")?.labels ?? {}, nameOf = l => { const a = Object.entries(labels).find(([, v]) => v === l); return a ? sceneOf(c).tokens.get(a[0])?.name ?? null : null; }, named = t => String(t ?? "").replace(/\b[EM]\d{1,3}\b/g, l => nameOf(l) ?? l);
    const head = `<p><b>Give orders</b> <span class="leb-mine">${escW(cur.name)} leads ${escW(p.band)} · one a round · speaking costs no action</span></p>`;
    if (p.last) return `<div class="leb-card leb-ob">${head}<p><b>Order given in round ${p.last.r}:</b> ${escW(named(p.last.words))}. <span class="leb-mine">The next one can go out in round ${p.last.r + 1}.</span></p></div>`;
    if (p.pending) return `<div class="leb-card leb-ob">${head}<p class="hint">Giving the order…</p>${runnerProblem() ? `<p class="leb-warn">${escW(runnerProblem())}</p>` : ""}</div>`;
    const refused = p.refused ? `<p class="leb-warn">The order wasn't given: ${escW(named(p.refused))}</p>` : "";
    const mine = t => pro(t, formsFor(c, cur.id));   /* the box is about the creature she plays: its own pronoun (0.30.1) */
    if (!p.can.ok) return mine(`<div class="leb-card leb-ob">${head}<p class="hint">{They} can't give an order now: ${escW(p.can.why)}.</p>${refused}</div>`);
    const btn = k => `<button type="button" data-ord="${k}" class="${d.mode === k ? "leb-sel" : ""}">${QUICK[k]}</button>`;
    const at = d.at ?? p.square, target = p.targets.find(t => t.id === d.targetId) ?? null, job = p.jobs.find(j => j.id === d.job) ?? null;
    let fields = "", words = "";
    if (d.mode === "fallBack") { words = orderWords({ part: "fallBack" }, { fallBack: p.can.fallBack }); if (!p.can.fallBack) fields = `<p class="hint">{Their} band's plan doesn't say where falling back leads (Monster Minds, the band's page): they are told to fall back, no more.</p>`; }
    else if (d.mode === "on") { fields = `<div class="leb-of"><label>Who</label><select data-of="targetId"><option value="">choose…</option>${p.targets.map(t => `<option value="${escW(t.id)}" ${t.id === d.targetId ? "selected" : ""}>${escW(t.name)}</option>`).join("")}</select></div><p class="hint">${p.targets.length ? `Only creatures ${escW(cur.name)} perceives this round are in the list.` : `${escW(cur.name)} perceives nobody to send them at this round.`}</p>`;
      words = target ? `everyone on ${target.name}` : ""; }
    else if (d.mode === "hold") { fields = `<div class="leb-of"><label>Where</label><span>square ${at[0]}, ${at[1]}${d.at ? "" : " (where {they} {stands|stand})"}</span><button type="button" data-ordpick style="flex:0 0 auto;width:auto"><i class="fa-solid fa-crosshairs"></i> Pick on the map</button></div>`; words = orderWords({ part: "objective", at }); }
    else if (d.mode === "other") { fields = `<div class="leb-of"><label>For</label><select data-of="job"><option value="">the whole band (its goal)</option>${p.jobs.map(j => `<option value="${escW(j.id)}" ${j.id === d.job ? "selected" : ""}>${escW(j.name)} (their job)</option>`).join("")}</select></div><div class="leb-of"><label>Told</label><input type="text" data-of="text" maxlength="${ORDER_CAPS.text}" placeholder="What they are to do, in a few words (names are fine)" value="${escW(d.text)}"></div>`;
      words = p.gate?.text && !p.refusal ? orderWords({ part: job ? "job" : "objective", job: job?.id, text: p.gate.shown }, { jobName: job?.name ?? "" }) : ""; }
    const say = d.mode ? `<div class="leb-of"><label>Said aloud</label><input type="text" data-of="say" maxlength="${ORDER_CAPS.say}" placeholder="One sentence, optional: for the chat and the History" value="${escW(d.say)}"></div>` : "";
    const prev = d.mode ? (p.refusal ? `<p class="leb-warn">${escW(p.refusal)}</p>` : words ? `<p class="leb-prev">The band is told: “Your leader orders: ${escW(words)}.”${p.hearers.lang ? ` <span class="leb-mine">Spoken in ${escW(p.langName(p.hearers.lang))}.</span>` : ""}</p>` : "") : `<p class="hint">With no order given, the last plan stands.</p>`;
    const go = d.mode ? `<div class="leb-btns"><button type="button" data-ordgo><i class="fa-solid fa-bullhorn"></i> Give the order</button><button type="button" data-ord=""><i class="fa-solid fa-xmark"></i> Cancel</button></div>` : "";
    return mine(`<div class="leb-card leb-ob" data-ordtoken="${escW(cur.id)}">${head}<div class="leb-btns">${["fallBack", "on", "hold", "other"].map(btn).join("")}</div>${fields}${say}${prev}${d.mode ? this._hearHtml(p.hearers) : ""}${refused}${go}</div>`);
  }
  /** What the monsters' steps left for her (0.72.0): every open line, on whoever's card is up, with what the turn does once they are dealt with. */
  _owedBox(c, r) {
    const lines = c.started ? owedLines(c.getFlag(ID, "turns") ?? {}, fightNow(c)) : []; keepAim(c.id, lines.map(x => x.key)); if (!lines.length) return "";
    /* only a turn that is waiting for these very lines says what comes next; one waiting with nothing listed has its own words in the note */
    const wait = r && (r.gmWait && r.state === "ready" ? "step" : r.gmEnded && r.state === "done" ? "end" : null), held = wait && lines.some(x => x.holds && x.r === r.id && x.step === (r.pos ?? 0) - 1), auto = !!sceneOf(c)?.tokens.get(r?.tokenId)?.getFlag(ID, "auto");
    const tail = !held ? "" : auto ? wait === "end" ? "Auto ends the turn when these are done." : "Auto goes on when these are done." : wait === "end" ? "" : `Then press “${mainButton(r).label}”.`;
    return owedHTML(lines, { tail, open: !!this._owedMore });
  }
  _bindOwed(root, c) {
    root.querySelector("[data-owedmore]")?.addEventListener("toggle", ev => { this._owedMore = ev.currentTarget.open; });
    root.querySelectorAll("[data-owed] [data-ow]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const key = el.closest("[data-owed]").dataset.owed, a = el.dataset.ow, rec = c.getFlag(ID, "turns")?.owed?.[key], fail = e => { ui.notifications.error(e.message); if (this.rendered) this.render(); };
      if (a === "select") return aimOwed(c, key, rec).catch(fail);
      el.closest("[data-owed]").querySelectorAll("button").forEach(b => { b.disabled = true; });   /* one press a line; the redraw takes the line away */
      closeOwed(c, key, a).then(() => { if (a !== "right") dropAim(key); }).catch(fail); }));
  }
  /** The Speak / Yield box (0.32.0; Rhea's q-19, her two samples approved 2026-11-12): on the card whenever the creature whose turn it is is
      one she plays (not ticked for Angel, or taken with Play it myself). One sentence to the party in a language on its sheet, shown to each
      player by their character's languages, or Yield. Who of the party will understand is for her eyes only. The draft is this browser's. */
  _speakBox(c) {
    const cur = c.started ? c.combatant?.token : null, p = cur ? speakPreview(c, cur.id) : null; if (!p) return "";
    if (!this._speak || this._speak.fight !== c.id || this._speak.token !== cur.id || this._speak.round !== c.round) this._speak = { fight: c.id, token: cur.id, round: c.round, words: "", lang: p.lang };   /* 0.57.0 (EB-53): keyed by the fight too */
    const d = this._speak; if (!p.langs.some(l => l.slug === d.lang)) d.lang = p.lang;
    const f = formsFor(c, cur.id), mine = t => pro(t, f), langList = p.langs.map(l => l.name).join(", ");
    const refused = p.refused ? `<p class="leb-warn">It wasn't said: ${esc(p.refused)}.</p>` : "";
    const yieldBtn = (label, title) => p.can.yield.ok ? `<button type="button" data-sy="yield" title="${esc(title)}"><i class="fa-solid fa-hand"></i> ${label}</button>` : "";
    const yieldWhy = p.can.yield.ok ? "" : `<p class="hint">${esc(mine("{They} can't yield now: "))}${esc(p.can.yield.why)}.</p>`;
    if (p.pending) return `<div class="leb-card leb-sy" data-sytoken="${esc(cur.id)}"><p><b>Speak or yield</b> <span class="leb-mine">${escW(p.name)}</span></p><p class="hint">Saying it…</p><div class="leb-btns"><button type="button" data-sy="cancel" title="Take it back before it is said"><i class="fa-solid fa-xmark"></i> Cancel</button></div></div>`;
    if (!p.langs.length) {   /* a creature with no language: only its sign */
      if (!p.can.yield.ok && !refused) return "";
      return `<div class="leb-card leb-sy" data-sytoken="${esc(cur.id)}"><p><b>Yield</b> <span class="leb-mine">· ${escW(p.name)} speaks no language</span></p>${p.can.yield.ok ? `<p class="hint">${mine("{They} can't speak, but {they} can stand down. {Their} sign in chat:")} “${esc(p.sign)}”</p>` : yieldWhy}${refused}<div class="leb-btns">${yieldBtn("Yield (surrender)", mine("{They} {stands|stand} down: {their} turn ends, and Accepted or Fight on is then yours to press."))}</div></div>`;
    }
    const head = `<p><b>Speak or yield</b> <span class="leb-mine">· ${escW(p.name)} knows ${esc(langList)}. One sentence a round, at no cost.</span></p>`;
    if (p.last) {   /* said (or yielded) this round: the box folds to what was said */
      const said = p.last.words ? `Said in round ${p.last.r}${p.last.langName ? `, in ${esc(p.last.langName)}` : ""}: “${escW(p.last.words)}”` : `Said nothing in round ${p.last.r}.`;
      return `<div class="leb-card leb-sy" data-sytoken="${esc(cur.id)}"><p><b>Speak or yield</b> <span class="leb-mine">· ${escW(p.name)}</span></p><div class="leb-box leb-box-info">${said} The next sentence can go out in round ${p.last.r + 1}.</div>${refused}${p.can.yield.ok ? `<div class="leb-btns">${yieldBtn("Yield (surrender)", mine("{They} {stands|stand} down without another word: {their} turn ends."))}</div><p class="hint">Yield stays available the same round: a monster can bargain and then give up.</p>` : yieldWhy}</div>`;
    }
    if (!p.can.say.ok && !p.can.yield.ok) return `<div class="leb-card leb-sy">${head}<p class="hint">${esc(mine("{They} can't speak now: "))}${esc(p.can.say.why)}.</p>${refused}</div>`;
    const ln = p.langs.find(l => l.slug === d.lang)?.name ?? d.lang, u = whoUnderstands(p.party, d.lang);
    const knows = u.knows.length ? `<div class="leb-hr"><span class="leb-yes">✓</span><span>${escW(u.knows.join(" · "))} ${u.knows.length === 1 ? "knows" : "know"} ${esc(ln)}</span></div>` : "";
    const not = `<div class="leb-hr"><span class="leb-no">✗</span><span>${u.not.length ? `${escW(u.not.join(" · "))} ${u.not.length === 1 ? "doesn't" : "don't"}` : u.knows.length ? "Nobody else" : "Nobody in the party knows it"}. Anyone without ${esc(ln)} reads “${p.voice ? "A voice shouts" : "Shouts"} something in ${esc(ln)}.”</span></div>`;
    const voice = p.voice ? `<p class="hint">${mine("{They} {is|are} hidden from the party: players see the speaker as “A voice”, and speaking keeps {them} hidden.")}</p>` : "";
    const form = p.can.say.ok ? `<div class="leb-of"><label>${mine("{They} {says|say}")}</label><input type="text" data-sy-f="words" maxlength="${SAY_CAP}" placeholder="One sentence to the party" value="${escW(d.words)}"></div>
      <div class="leb-of"><label>In</label><select data-sy-f="lang">${p.langs.map(l => `<option value="${esc(l.slug)}" ${l.slug === d.lang ? "selected" : ""}>${esc(l.name)}</option>`).join("")}</select></div>
      <div class="leb-hear"><p class="hint">Who will understand it</p>${knows}${not}</div>${voice}` : `<p class="hint">${esc(mine("{They} can't speak now: "))}${esc(p.can.say.why)}.</p>`;
    const btns = `<div class="leb-btns">${p.can.say.ok ? `<button type="button" data-sy="speak"><i class="fa-solid fa-comment"></i> Speak</button><button type="button" data-sy="clear"><i class="fa-solid fa-eraser"></i> Clear</button><span class="leb-gap"></span>` : ""}${yieldBtn(p.can.say.ok ? "Yield with these words" : "Yield (surrender)", mine("{They} {stands|stand} down: {their} turn ends, and Accepted or Fight on is then yours to press. The words are optional."))}</div>`;
    const foot = `<p class="hint">Speak posts one public line. ${mine("Yield ends {their} turn and stands {them} down until you press Accepted or Fight on.")}</p>`;
    return `<div class="leb-card leb-sy" data-sytoken="${esc(cur.id)}">${head}${form}${yieldWhy}${refused}${btns}${foot}</div>`;
  }
  /** Hold here's square from a click on the map (as the Change panel's Pick). */
  _pickOrder() {
    const d = this._order; if (!d || !canvas.ready) return; this._endPick?.();
    const stage = canvas.stage; this.minimize(); ui.notifications.info("Click the square to hold (right-click or Escape to cancel).");
    const end = () => { stage.off("pointerdown", on); document.removeEventListener("keydown", key, true); Hooks.off("canvasTearDown", torn); this._endPick = null; };
    const stop = () => { end(); if (this.rendered) this.maximize().then(() => this.render()); };
    const on = ev => { if (ev.button === 2) return stop(); if (ev.button !== 0) return; const pt = ev.getLocalPosition(stage), dim = canvas.scene.dimensions, sq = [Math.floor((pt.x - dim.sceneX) / dim.size), Math.floor((pt.y - dim.sceneY) / dim.size)];
      if (sq[0] < 0 || sq[1] < 0 || sq[0] >= gridSquares(dim)[0] || sq[1] >= gridSquares(dim)[1]) return ui.notifications.warn("Click a square inside the map.");
      d.at = sq; stop(); };
    const key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); stop(); } };
    const torn = () => { end(); if (this.rendered) this.maximize(); };   /* 0.57.0 (EB-53): a new map ends the pick and brings the window back */
    stage.on("pointerdown", on); document.addEventListener("keydown", key, true); Hooks.on("canvasTearDown", torn); this._endPick = end;
  }
  _replaceHTML(html, content) { const was = content.querySelector(".leb-body"), turn = was?.dataset.turn, top = was?.scrollTop ?? 0;
    content.innerHTML = pro(html); const body = content.querySelector(".leb-body"); if (body && was && body.dataset.turn === turn) body.scrollTop = top; }   /* a net: a pronoun marker nothing turned reads as "it", never as a brace (0.30.1) */
  /** The fight-start look's card (0.33.0, Rhea's R4-4 samples): Angel's suggestions from what the monsters perceive now, each with who it applies
      to, the line, the line now (crossed out), the change and why, Accept / Keep, then Accept all / Keep all; or that it didn't happen, or is off.
      Angel's words and the lines' words are never read for pronoun markers (`escW`). Gone once dismissed. */
  _lookCard(c) {
    const l = lookNow(c); if (!l || l.dismissed || l.state === "off") return "";   /* none was due with Angel off: nothing to tell (0.68.1) */
    const n = namer(c.getFlag(ID, "turns")?.labels ?? {}, Object.fromEntries(sceneOf(c)?.tokens.map(t => [t.id, t.name]) ?? [])), w = s => escW(n.named(s));
    const end = lookEndWords(l);
    /* 0.69.0 (F2 of the dress rehearsal): once there is nothing left to answer it is one line, not a box that pushes the plan down until dismissed */
    const line = (words, more) => `<div class="leb-card leb-look leb-lookline" title="${escW(more)}"><span>Fight-start look: ${escW(words)}</span> <button type="button" data-lookdo="dismiss" aria-label="Dismiss" title="Dismiss"><i class="fa-solid fa-xmark"></i></button></div>`;
    if (end) return line(l.state === "missed" ? "no answer in time, so the stored profiles stand." : end, end);
    if (l.state === "asked") return "";   /* the head line says so (0.68.0) */
    const items = Object.entries(l.items ?? {}), open = openItems(l);
    const box = ([i, x]) => `<div class="leb-box leb-box-info" data-look="${esc(i)}"><div><b>${escW(x.to === "kind" ? x.kindName : x.name)}</b> · ${esc(lookWho(x))} · line “${esc(lineName(x.line))}” <span class="leb-tag leb-tag-ok">Angel's</span></div>`
      + `<div>Now: ${x.now ? `<s>${w(x.now)}</s>` : "<em>nothing written</em>"}</div><div>Change to: ${w(changeWords(x))}</div>${x.why ? `<div class="leb-mine">Why: ${w(x.why)}</div>` : ""}`
      + (x.answer ? `<div><b>${x.answer === "accept" ? "✓ Accepted" : "Kept as it was"}</b></div>` : `<div class="leb-btns"><button type="button" data-lookdo="accept"><i class="fa-solid fa-check"></i> Accept</button><button type="button" data-lookdo="keep"><i class="fa-solid fa-xmark"></i> Keep</button></div>`) + `</div>`;
    if (items.length && !open.length) { const yes = items.filter(([, x]) => x.answer === "accept").length, no = items.length - yes;
      return line(`${[yes ? `${yes} accepted` : "", no ? `${no} turned down` : ""].filter(Boolean).join(", ")}.`, items.map(([, x]) => `${x.to === "kind" ? x.kindName : x.name}, ${lineName(x.line)}: ${x.answer === "accept" ? "accepted" : "kept as it was"}`).join("; ")); }
    const fits = (l.fits ?? []).map(lb => l.monsters?.[lb]?.name).filter(Boolean);
    /* nothing to change (seen live on the API route, 0.33.0): one line, not the reminder and a second "nothing to change" */
    if (!items.length) return line("nothing to change.", `Angel found nothing to change${fits.length ? ` for ${n.named(fits.join(", "))}` : ""}: the stored profiles fit what the monsters see.`);
    return `<div class="leb-card leb-look"><b>Fight-start look</b>: from what the monsters perceive now · ${items.length} suggestion${items.length === 1 ? "" : "s"}`
      + `<p class="hint">Until you answer, the stored profiles are used as they are. What you accept lasts for this fight only; it never reaches the library.</p>`
      + items.map(box).join("") + (fits.length ? `<p class="hint">Nothing to change for ${escW(fits.join(", "))}: the stored profile${fits.length === 1 ? " still fits" : "s still fit"} what the monsters see.</p>` : "")
      + (open.length > 1 ? `<div class="leb-btns"><button type="button" data-lookdo="acceptall"><i class="fa-solid fa-check-double"></i> Accept all</button><button type="button" data-lookdo="keepall"><i class="fa-solid fa-xmark"></i> Keep all</button></div>` : "")
      + `</div>`;
  }
  /** A field of the Change panel into the draft (this browser only, until sent). */
  _field(el) {
    const d = this._draft; if (!d) return; const f = el.dataset.f;
    if (f === "note") { d.note = el.value; d.preview = null; return; }
    const k = Number(el.closest("[data-k]")?.dataset.k), e = d.edits[k] ??= {};
    if (f === "remove") { e.remove = el.checked; return this.render(); }
    if (f === "height") { e.height = el.value === "" ? undefined : Math.max(0, Math.round(Number(el.value))); return; }
    if (el.dataset.i != null) { const vals = [...el.closest("[data-k]").querySelectorAll(`[data-f="${f}"]`)].map(x => x.value.trim()), xy = vals.map(v => Math.round(Number(v)));
      e[f] = vals.every(v => v === "") ? undefined : vals.some(v => v === "") || !xy.every(v => Number.isFinite(v) && v >= 0) ? null : xy; return; }   /* null: half filled, refused on sending */
    e[f] = el.value;
  }
  /** Pick: the window steps aside, the next left click on the map gives the square (its top-left corner, for a burst's "at"). A right-click or
      Escape cancels; closing the window or a new map ends it too, so no listener is left behind. */
  _pick(k, f) {
    const d = this._draft; if (!d || !canvas.ready) return; this._endPick?.();
    const stage = canvas.stage; this.minimize(); ui.notifications.info("Click a square on the map (right-click or Escape to cancel).");
    const end = () => { stage.off("pointerdown", on); document.removeEventListener("keydown", key, true); Hooks.off("canvasTearDown", torn); this._endPick = null; };
    const stop = () => { end(); if (this.rendered) this.maximize().then(() => this.render()); };
    const on = ev => { if (ev.button === 2) return stop(); if (ev.button !== 0) return; const p = ev.getLocalPosition(stage), dim = canvas.scene.dimensions;
      const sq = [Math.floor((p.x - dim.sceneX) / dim.size), Math.floor((p.y - dim.sceneY) / dim.size)];
      /* 0.57.0 (EB-29): a click off the map's squares (the padding round it) gives no square */
      if (!(sq[0] >= 0 && sq[1] >= 0 && sq[0] < gridSquares(dim)[0] && sq[1] < gridSquares(dim)[1])) { ui.notifications.warn("That's off the map: click a square on it."); return; }
      (d.edits[k] ??= {})[f] = sq; stop(); };
    const key = ev => { if (ev.key === "Escape") { ev.stopPropagation(); stop(); } };
    const torn = () => { end(); if (this.rendered) this.maximize(); };   /* 0.57.0 (EB-53): a new map ends the pick and brings the window back */
    stage.on("pointerdown", on); document.addEventListener("keydown", key, true); Hooks.on("canvasTearDown", torn); this._endPick = end;
  }
  /** While she types in the Change panel, a redraw waits (the field would be replaced mid-word); it happens when the panel loses focus. In a notebook
      fold-out the same goes for its box and buttons, but not for the fold-out's own title: a click that opens or closes it leaves focus on that
      `<summary>`, and counting it held every redraw until she clicked elsewhere (0.29.1, bug B-2: a ready plan showed as "Waiting for a plan"). */
  _typing() { if (isHeld(this)) return true;   /* a press anywhere in the window, or an open list (0.67.2) */ const a = this.element?.ownerDocument.activeElement; return !!a && !!this.element?.contains(a) && ((!!a.closest?.(".leb-edit") && (a.tagName === "TEXTAREA" || a.tagName === "SELECT" || (a.tagName === "INPUT" && !["checkbox", "radio", "button"].includes(a.type)))) || (!!a.closest?.(".leb-nb") && a.tagName !== "SUMMARY") || (!!a.closest?.(".leb-ob") && a.tagName === "INPUT" && a.type === "text") || (!!a.closest?.(".leb-sy") && a.tagName === "INPUT" && a.type === "text")); }
  _onFirstRender(context, options) { watchPress(this, () => { if (this._deferred && this.rendered && !this._typing()) { this._deferred = false; this.render(); } }); return super._onFirstRender?.(context, options); }
  render(...args) { if (this.rendered && this._typing()) { this._deferred = true; return this; } return super.render(...args); }
  async _onClose(options) { const party = this._party, who = this._who; this._party = this._who = null; party?.close(); who?.close(); clearInterval(this._clock); this._pressing = false; this._endPick?.(); this._draft = null; this._deferred = false; this._nbDraft = {}; this._nbPrev = {}; this._order = null; this._speak = null; return super._onClose?.(options); }   /* the window object is reused when reopened: a draft must not come back with it */
  /** What Angel will get, or what is wrong with the note, is drawn under its box, below what the window shows: bring it and its button into view. */
  async _showNote() { this._deferred = false; await super.render();   /* now, not once the press is over: this runs inside it, and a held redraw would come after the scroll */
    this.element?.querySelector(".leb-edit .leb-shown")?.scrollIntoView({ block: "nearest" }); }
  /** The Change panel's buttons. Sending never waits for Angel: the card follows the request as usual. */
  async _change(a, c, id, r, el) {
    if (a === "change") { this._draft = { id, fight: c.id, fp: planPrint(r), edits: [], note: "" }; return this.render(); }
    if (a === "cancel") { this._draft = null; return this.render(); }
    if (a === "cancelchange") return cancelChange(c, id).catch(e => ui.notifications.error(e.message));
    const d = this._draft; if (!d || d.id !== id || this._sending) return;
    if (a === "sendnote") { if (!String(d.note ?? "").trim()) return ui.notifications.warn("Write what you want Angel to do first."); d.preview = previewNote(c, id, d.note); return this._showNote(); }
    this._sending = true; el.disabled = true;   /* one send: a redraw before the save lands brings the button back */
    try {
      if (a === "confirmnote") { if (!d.preview) { d.preview = previewNote(c, id, d.note); return this._showNote(); }   /* the note was changed after its preview (0.33.1, review): she sees it again before it goes */
        await askAngel(c, id, d.note, d.fp); notePress(c, id, "Send note to Angel"); }
      else { const raw = (r?.plan?.steps ?? []).slice(r?.pos ?? 0), steps = applyEdits(raw, d.edits);
        const half = raw.findIndex((s, k) => Object.values(d.edits[k] ?? {}).includes(null)); if (half >= 0) { const l = stepLabels(costed(r), r?.spent, { reaction: !!r?.reaction })[(r?.pos ?? 0) + half]; return ui.notifications.warn(`${l || `Step ${(r?.pos ?? 0) + half + 1}`}: a square needs both numbers.`); }
        if (JSON.stringify(steps) === JSON.stringify(raw)) return ui.notifications.warn("Nothing is changed yet.");
        await changePlan(c, id, steps, d.fp); notePress(c, id, "Use my changes"); }
      d.preview = null;   /* the draft stays until the change is accepted, so a refusal can be fixed; a note's new request drops it */
    } catch (e) { ui.notifications.error(e.message); }
    finally { this._sending = false; if (el.isConnected) el.disabled = false; this.render(); }
  }
  /** Who plays' controls. A refused write redraws both windows, so a box always shows what is stored. */
  _bindWho(root, c) {
    root.querySelector('select[name="route"]')?.addEventListener("change", ev => { setRoute(c, ev.target.value).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); });
    root.querySelector('input[name="partyGoal"]')?.addEventListener("change", ev => { setPartyGoal(c, ev.target.value).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); });
    root.querySelector('input[name="flee"]')?.addEventListener("change", ev => { setFlee(c, ev.target.checked).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); });
    root.querySelectorAll(".leb-o[data-token] input[type=checkbox]").forEach(el => el.addEventListener("change", () => { const t = sceneOf(c)?.tokens.get(el.closest("[data-token]").dataset.token); if (!t) return;
      /* 0.57.0 (EB-29): a refused write says so, and the window redraws to what is stored */
      t.setFlag(ID, el.name, el.checked).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); }));
    /* the Model list (0.40.0, F-4): choosing the rule's own pick clears hers, so the row goes back to plain */
    root.querySelectorAll(".leb-o[data-token] select[data-model]").forEach(el => el.addEventListener("change", () => { const tid = el.closest("[data-token]").dataset.token, t = sceneOf(c).tokens.get(tid); if (!t) return;
      const rule = modelOf(t, c).rule; el.disabled = true; setModelPick(sceneOf(c), [tid], el.value === rule ? null : el.value).catch(e => ui.notifications.error(e.message)).finally(() => { if (this.rendered) this.render(); }); }));
    /* a group's tick: half-ticked when only some of its monsters are; one update for the tokens whose own tick differs, read again at the click */
    root.querySelectorAll(".leb-grp input[type=checkbox]").forEach(el => { el.indeterminate = el.dataset.state === "some";
      el.addEventListener("change", () => { const ids = groupChanges(el.closest("[data-ids]").dataset.ids.split(",").filter(Boolean), tickRows(c), el.name, el.checked);
        if (!ids.length) return;
        /* the group boxes wait for the redraw the update brings, so a second click can't act on ticks that haven't arrived yet; a refused write redraws
           the window, which puts the boxes back to what the tokens really say (0.22.0 review) */
        root.querySelectorAll(".leb-grp input[type=checkbox]").forEach(b => { b.disabled = true; });
        sceneOf(c).updateEmbeddedDocuments("Token", ids.map(id => ({ _id: id, [`flags.${ID}.${el.name}`]: el.checked }))).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); }); });
  }
  _bindYield(root, c) {
    /* a yield's answers: one press (every button for that monster goes grey at once, so a second click on this page lands on a disabled button) */
    root.querySelectorAll("[data-yield]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const tid = el.closest("[data-ytoken]")?.dataset.ytoken, a = el.dataset.yield; if (!tid) return;
      root.querySelectorAll(`[data-ytoken="${tid}"] [data-yield]`).forEach(b => { b.disabled = true; });
      (a === "accept" ? acceptYield(c, tid) : a === "back" ? backInFight(c, tid) : refuseYield(c, tid, { own: a === "own" })).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); }));
  }
  /** The key for the main button (0.68.0): true when the press did something, so Foundry looks no further. */
  pressMain() { const asks = openWindows().some(a => isPrompt(a) && a.rendered);   /* a question on the screen, ours or PF2e's, is answered first */
    const b = this.rendered && !this.minimized && !asks ? this.element.querySelector('.leb-main [data-do="accept"]') ?? this.element.querySelector('.leb-main [data-do="doit"]') : null; if (!b || b.disabled) return false;
    /* a redraw before the first press is saved draws the button lit again: the same step is asked for once */
    const { request, pos } = b.closest(".leb-main").dataset, step = `${request} ${pos}`; if (this._sent?.step === step && Date.now() - this._sent.at < 1500) return true;
    this._sent = { step, at: Date.now() }; b.click(); return true; }
  _onRender() {
    const root = this.element, c = this.combat;
    /* the light goes grey on its own two minutes after the last ask, with nothing else changing */
    /* either route's light (0.31.0), and Wake Angel's 20 s before "Nothing answered" */
    clearTimeout(this._grey); const wake = apiWakeNow() === "waking" ? (game.settings.get(ID, "apiWake")?.at ?? 0) + WAKE_MS - clock() : 0;
    const lefts = [brainListening("chat") ? brainSeenAt("chat") + LISTEN_MS - clock() : 0, apiLightLeft(), wake].filter(x => x > 0), left = lefts.length ? Math.min(...lefts) : 0;
    if (left > 0) this._grey = setTimeout(() => { if (this.rendered) this.render(); }, left + 500);
    /* End turn (0.40.0, F-1): as the tracker's Next turn; with plan steps left she is asked first */
    root.querySelector("[data-end]")?.addEventListener("click", async ev => { ev.preventDefault(); const el = ev.currentTarget, st = endTurnState(c); if (!st.can) { ui.notifications.warn(st.why); return; }
      const at = { round: c.round, combatantId: c.combatant?.id ?? null, left: st.left, open: st.open.map(x => x.key) };
      if (st.open.length) { const how = await askEndTurn(st.open, st.left); if (how === "stay") return; at.skip = how === "skip"; }   /* 0.72.0: never over something she still has to do without a word */
      else if (st.left) { const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "End turn" }, ...verbs("End turn", "Keep going"), content: `<p>${st.left} step${st.left === 1 ? "" : "s"} left. End anyway?</p>`, rejectClose: false }); if (!ok) return; }
      el.disabled = true; endTurn(c, at).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); });
    /* the party reactions window (0.40.0, F-2) */
    root.querySelector("[data-rollall]")?.addEventListener("click", ev => { ev.preventDefault(); ev.currentTarget.disabled = true; rollEveryone(c).catch(e => { ui.notifications.error(e.message); }).finally(() => { if (this.rendered) this.render(); }); });
    root.querySelector("[data-build]")?.addEventListener("click", ev => { ev.preventDefault(); this.onBuild?.(); });
    this._bindOwed(root, c);
    this.fitHeight();
    root.querySelector("[data-party]")?.addEventListener("click", ev => { ev.preventDefault(); this._party ??= new PartyApp(this); Promise.resolve(this._party.render(true)).finally(() => { if (this.rendered) this.render(); }); });
    if (!c && !game.combats.some(x => x.started)) { this._party?.close(); this._who?.close(); }   /* the fight is over: nothing left for them to show */
    if (this._party?.rendered) this._party.render();
    root.querySelector("[data-who]")?.addEventListener("click", ev => { ev.preventDefault(); this._who ??= new WhoApp(this); this._who.render(true); });
    if (this._who?.rendered) this._who.render();
    root.querySelector("[data-nbs]")?.addEventListener("click", ev => { ev.preventDefault(); this._nbShown = !this._nbShown; const id = root.querySelector(".leb-body")?.dataset.tok; if (this._nbShown && id) this._nbOpen?.add(id); this.render(); });
    /* the seconds Angel has been thinking: only the number changes, no redraw */
    clearInterval(this._clock); const since = root.querySelector("[data-since]"); if (since) this._clock = setInterval(() => { if (!since.isConnected) return clearInterval(this._clock); since.textContent = String(Math.max(0, Math.round((clock() - Number(since.dataset.since)) / 1000))); }, 1000);
    root.querySelectorAll("[data-request] [data-do]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const id = el.closest("[data-request]").dataset.request, a = el.dataset.do; const r = c.getFlag(ID, "turns")?.requests?.[id];
      if (["change", "useedit", "sendnote", "confirmnote", "cancel", "cancelchange"].includes(a)) return this._change(a, c, id, r, el);
      if (a === "readycont") { el.disabled = true; notePress(c, id, "Continue"); return readyAct(c, null, "done", "", id).catch(e => { ui.notifications.error(e.message); el.disabled = false; }); }   /* after a readied action (0.35.0) */
      if (a === "askagain") { el.disabled = true; notePress(c, id, "Ask Angel again"); return askAgain(c, id).catch(e => { if (/isn't waiting on refused plans/.test(e.message)) ui.notifications.info("Angel is already being asked again."); else ui.notifications.error(e.message); el.disabled = false; }); }   /* a second GM's press is no error (review 10) */   /* 0.50.0 */
      if (a === "wake") { el.disabled = true; return wakeAngel(c, id).catch(e => { ui.notifications.error(e.message); el.disabled = false; }); }   /* the API route (0.31.0): the bridge's worker sees it within seconds */
      if (a === "handpast") { el.disabled = true; notePress(c, id, "Use the card's buttons"); return handPast(c, id).catch(e => ui.notifications.error(e.message)); }   /* 0.77.0 */
      if (a === "reactdo" || a === "reactskip") { el.disabled = true; notePress(c, id, a === "reactdo" ? "Do it" : "Skip"); return (a === "reactdo" ? doReaction(c, id) : skipReaction(c, id)).catch(e => ui.notifications.error(e.message)); }   /* a monster's reaction (0.21.0) */
      if (a === "letgo" || a === "letband" || a === "extend") root.querySelectorAll(`[data-request="${id}"] [data-do="letgo"],[data-request="${id}"] [data-do="letband"],[data-request="${id}"] [data-do="extend"]`).forEach(b => { b.disabled = true; });   /* one press: a second click on this page lands on a disabled button (another GM's page greys its own only when the record comes back) */
      if (a === "newplan") { el.disabled = true; notePress(c, id, "New plan"); return askAngel(c, id, NEW_PLAN, planPrint(r)).catch(e => { ui.notifications.error(e.message); el.disabled = false; }); }
      notePress(c, id, a === "accept" ? "Accept and play the turn" : a === "doit" ? mainButton(r).label : a === "hold" ? "Hold" : a === "rollfor" ? "Roll it for them" : a === "extend" ? `Extend map ${el.dataset.side}` : a === "letgo" ? (bandStillFighting(c, r?.tokenId) ? BAND_GO.one : "Let them get away") : a === "letband" ? BAND_GO.all : "Play it myself", a === "rollfor" ? { for: el.dataset.for } : {});   /* for the history window */
      el.disabled = true;   /* 0.56.0 (EB-48): one press of Do it, Hold, Roll it for them or Play it myself on this page; a redraw brings the button back */
      if (a === "accept") root.querySelectorAll(".leb-main button").forEach(b => { b.disabled = true; });
      (a === "accept" ? acceptPlan(c, id) : a === "doit" ? doIt(c, id) : a === "hold" ? hold(c, id) : a === "rollfor" ? rollFor(c, id, el.dataset.for) : a === "extend" ? extendMap(c, id, el.dataset.side) : a === "letgo" ? letGo(c, id) : a === "letband" ? letBandGo(c, id) : playMyself(c, id)).catch(e => { ui.notifications.error(e.message); el.disabled = false; this._sent = null; }); }));
    /* reactions on the card (0.20.0): the GM's own answers, and Continue. A React that needs no roll (Shield Block and the like) is used at once. */
    root.querySelectorAll("[data-request] [data-rx]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const id = el.closest("[data-request]").dataset.request, a = el.dataset.rx, r = c.getFlag(ID, "turns")?.requests?.[id], rx = r?.react; if (!rx) return;
      el.disabled = true;
      if (a === "cont") { notePress(c, id, "Skip the rest"); return continueReactions(c, id).catch(e => ui.notifications.error(e.message)); }
      const x = rx.list.find(y => y.id === el.dataset.row), answer = a === "react" && !makesItself(x?.slug, x) ? "done" : a;   /* Reactive Strike and the Pause rows (0.36.0) wait for Done */
      answerReaction(c.id, id, rx.key, el.dataset.row, answer).catch(e => ui.notifications.error(e.message)); }));
    /* a monster's repent or refuse, and the party's reaction boxes (0.27.0) */
    root.querySelectorAll("[data-request] [data-choose]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const id = el.closest("[data-request]").dataset.request;
      el.closest(".leb-btns")?.querySelectorAll("button").forEach(b => { b.disabled = true; }); notePress(c, id, el.dataset.choose === "repent" ? "Repent" : "Refuse"); chooseFor(c, id, el.dataset.choose).catch(e => ui.notifications.error(e.message)); }));
    /* the countdown: only the turn in hand, only while it runs (review finding 3) */
    clearTimeout(this._rxTick); const cur = c ? currentRequest(c) ?? finishedOf(c.getFlag(ID, "turns")?.requests ?? {}, c.round, c.combatant?.id) : null, ticking = [cur, ...(c ? Object.values(c.getFlag(ID, "turns")?.requests ?? {}).filter(x => x?.reaction && x.state === "running") : [])].find(x => x?.react && countingDown(x.react.list, x.react.answers ?? {}, x.react.until, clock())); if (ticking) this._rxTick = setTimeout(() => { if (this.rendered) this.render(); }, 1000);
    /* fight memory (0.25.0): the fold-outs stay open across redraws; a line typed in the add box is kept and a redraw waits while she types */
    /* 0.57.0 (EB-53): a notebook's draft and open fold-outs belong to one fight; a new fight on the same scene starts clean */
    if (this._nbFight !== c?.id) { this._nbFight = c?.id; this._nbOpen = new Set(); this._nbDraft = {}; this._nbPrev = {}; }
    this._nbOpen ??= new Set(); this._nbDraft ??= {}; this._nbPrev ??= {};
    root.querySelectorAll("details.leb-nb").forEach(d => d.addEventListener("toggle", () => { if (d.open) this._nbOpen.add(d.dataset.nb); else this._nbOpen.delete(d.dataset.nb); }));
    root.querySelectorAll(".leb-nb [data-nbadd]").forEach(el => { const tid = el.closest("[data-nb]").dataset.nb;
      el.addEventListener("input", () => { this._nbDraft[tid] = el.value; delete this._nbPrev[tid]; });
      el.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); el.closest(".leb-nbadd").querySelector('[data-nbdo="add"]')?.click(); } });
    });
    /* focus anywhere in a fold-out holds a redraw back (review 1: a redraw between the press and the release of a click on Add or a cross lost the click); it comes when focus leaves */
    root.querySelectorAll("details.leb-nb").forEach(d => d.addEventListener("focusout", () => setTimeout(() => { if (this._deferred && !this._typing()) { this._deferred = false; this.render(); } }, 0)));
    root.querySelectorAll(".leb-nb [data-nbdo]").forEach(el => el.addEventListener("click", async ev => { ev.preventDefault(); ev.stopPropagation(); const tid = el.closest("[data-nb]").dataset.nb, a = el.dataset.nbdo, keys = (el.dataset.keys ?? "").split(",").filter(Boolean);
      if (this._nbBusy) return; this._nbBusy = true; el.disabled = true;
      try {
        if (a === "cross" || a === "back") await rememberCross(c, tid, keys, a === "cross");
        else { const text = String(this._nbDraft[tid] ?? "").trim(); if (!text) { ui.notifications.warn("Write the line first."); return; }
          const prev = previewRemember(c, tid, text); if (prev.unknown.length || prev.ambiguous.length) { this._nbPrev[tid] = prev; return; }
          await rememberAdd(c, tid, text); delete this._nbDraft[tid]; delete this._nbPrev[tid]; }
      } catch (e) { ui.notifications.error(e.message); }
      finally { this._nbBusy = false; this._deferred = false; if (this.rendered) super.render(); } }));
    /* a failed command's answers (0.30.0): one press, as for a yield */
    root.querySelectorAll("[data-cmd]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const tid = el.closest("[data-ctoken]")?.dataset.ctoken; if (!tid) return;
      root.querySelectorAll(`[data-ctoken="${tid}"] [data-cmd]`).forEach(b => { b.disabled = true; });
      answerCommand(c, tid, el.dataset.cmd).catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); }));
    this._bindYield(root, c);
    /* the fight-start look's buttons (0.33.0): one press greys every look button on this page, so a second click there lands on a disabled one */
    root.querySelectorAll("[data-lookdo]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const a = el.dataset.lookdo, i = el.closest("[data-look]")?.dataset.look;
      root.querySelectorAll("[data-lookdo]").forEach(b => { b.disabled = true; });
      const done = a === "dismiss" ? dismissLook(c) : answerLook(c, a.endsWith("all") ? "all" : i, a.startsWith("accept") ? "accept" : "keep");
      done.catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); }));
    root.querySelectorAll('.leb-esc [data-do="bringback"]').forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const tid = el.closest("[data-token]").dataset.token; el.disabled = true;
      bringBack(c, tid).then(r => { ui.notifications.info(`${r.name} is back in the fight${r.initiative != null ? ` at initiative ${r.initiative}` : ""}.`); }).catch(e => { el.disabled = false; ui.notifications.error(e.message); }); }));
    /* the Change panel's fields go into the draft as they change, so a redraw (any fight update) keeps them */
    root.querySelectorAll(".leb-edit [data-f]").forEach(el => el.addEventListener(el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input", () => { this._field(el);
      if (el.dataset.f === "note") { const b = root.querySelector('[data-do="sendnote"]'), no = !el.value.trim(); if (b) { b.disabled = no; b.title = no ? "Write a note to Angel first, at the end of this list" : "Angel plans again with your note"; } } }));
    /* a redraw while she types would take the field away mid-word: wait until the panel loses focus (render is deferred, see render below) */
    root.querySelector(".leb-edit")?.addEventListener("focusout", () => setTimeout(() => { if (this._deferred && !this.element?.querySelector(".leb-edit")?.contains(this.element.ownerDocument.activeElement)) { this._deferred = false; this.render(); } }, 0));
    root.querySelectorAll(".leb-edit [data-pick]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); this._pick(Number(el.closest("[data-k]").dataset.k), el.dataset.pick); }));
    /* the Speak / Yield box (0.32.0): the draft is this browser's; a press goes to the runner like her orders */
    root.querySelectorAll(".leb-sy [data-sy-f]").forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { const d = this._speak; if (!d) return; d[el.dataset.syF] = el.value; if (el.tagName === "SELECT") { this._deferred = false; super.render(); } }));
    root.querySelectorAll('.leb-sy input[type=text]').forEach(el => { el.addEventListener("focusout", ev => { if (ev.relatedTarget?.closest?.(".leb-sy")) return;   /* a press inside the box: as the orders box */
        setTimeout(() => { if (!this._typing() && this.rendered && this._deferred) { this._deferred = false; super.render(); } }, 0); });
      el.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); el.blur(); } }); });
    root.querySelectorAll(".leb-sy [data-sy]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const d = this._speak, a = el.dataset.sy; if (!d || this._speaking) return;
      if (a === "clear") { d.words = ""; this._deferred = false; return super.render(); }
      if (a === "cancel") return cancelSpeak(c, d.token).catch(e => ui.notifications.error(e.message));
      if (a === "speak" && !d.words.trim()) return ui.notifications.warn("Write the sentence first.");
      this._speaking = true; el.disabled = true;
      gmSpeak(c, d.token, { words: d.words, lang: d.lang, yield: a === "yield" }).catch(e => ui.notifications.error(e.message)).finally(() => { this._speaking = false; this._deferred = false; if (this.rendered) super.render(); }); }));
    /* the Give orders box and the hearing calls (0.28.0) */
    root.querySelectorAll(".leb-ob [data-ord]").forEach(el => el.addEventListener("click", ev => { ev.preventDefault(); const d = this._order; if (!d) return; d.mode = el.dataset.ord || null; if (!d.mode) Object.assign(d, { targetId: "", at: null, job: "", text: "", say: "" }); this._deferred = false; super.render(); }));
    root.querySelectorAll(".leb-ob [data-of]").forEach(el => el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { const d = this._order; if (!d) return; d[el.dataset.of] = el.value; if (el.tagName === "SELECT") { this._deferred = false; super.render(); } }));
    /* her own words are checked when she leaves the field (a redraw while she types would take the field away mid-word) */
    root.querySelectorAll('.leb-ob input[type=text]').forEach(el => { el.addEventListener("focusout", ev => { if (ev.relatedTarget?.closest?.(".leb-ob")) return;   /* a click inside the box: a redraw between its press and release would lose it (the notebook's trap) */
        setTimeout(() => { if (!this._typing() && this.rendered) { this._deferred = false; super.render(); } }, 0); });
      el.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); el.blur(); } }); });
    root.querySelector(".leb-ob [data-ordpick]")?.addEventListener("click", ev => { ev.preventDefault(); this._pickOrder(); });
    root.querySelectorAll("[data-hear]").forEach(el => el.addEventListener("change", () => { el.disabled = true; setHearCall(c, el.dataset.hear, el.checked ? "no" : "yes").catch(e => { ui.notifications.error(e.message); if (this.rendered) this.render(); }); }));
    root.querySelector(".leb-ob [data-ordgo]")?.addEventListener("click", ev => { ev.preventDefault(); const d = this._order, el = ev.currentTarget; if (!d?.mode || this._ordering) return;
      if (d.mode === "on" && !d.targetId) return ui.notifications.warn("Choose who they go for first.");
      if (d.mode === "other" && !d.text.trim()) return ui.notifications.warn("Write what they are to do first.");
      this._ordering = true; el.disabled = true;
      const order = d.mode === "fallBack" ? { part: "fallBack" } : d.mode === "on" ? { part: "objective", targetId: d.targetId } : d.mode === "hold" ? { part: "objective", at: d.at ?? orderPreview(c, d.token)?.square } : { part: d.job ? "job" : "objective", ...(d.job ? { job: d.job } : {}), text: d.text.trim() };
      /* the draft stays until the order shows as given (the box then folds to one line), so a refusal by the runner loses none of her words (review 5) */
      giveOrder(c, d.token, { ...order, ...(d.say.trim() ? { say: d.say.trim() } : {}) }).catch(e => ui.notifications.error(e.message)).finally(() => { this._ordering = false; this._deferred = false; if (this.rendered) super.render(); }); });
    root.querySelector('[data-do="history"]')?.addEventListener("click", ev => { ev.preventDefault(); Hooks.callAll(`${ID}.openHistory`); });
  }
}
