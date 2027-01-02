/* The announcer (0.87.10; Rhea, 2027-01-01: "more announcer... engaging and interesting"): one line in the chat after every turn, a hero's too. Put together on the runner's page from what the turn's
   own cards said, by fixed wordings (wishlib.mjs): no thinking, no paid call. Each fact notes at that moment whether the heroes could see who it was about, and the unseen are never named. */
import { ID } from "./builder.mjs";
import { sceneOf, tableParts as P } from "./fight.mjs";
import { announce, hurtWord, plainItem } from "./wishlib.mjs";

const SETTING = "announcer", OUT = { criticalFailure: 0, failure: 1, success: 2, criticalSuccess: 3 };
export function registerAnnouncer() { game.settings.register(ID, SETTING, { name: "Announcer", hint: "One lively line in the chat after every turn, heroes' turns too, told from what happened. It costs nothing and never names a creature the heroes can't see.", scope: "world", config: true, type: Boolean, default: true }); }
const on = () => { try { return P.isRunner() && game.settings.get(ID, SETTING); } catch { return false; } };
let turn = null; const usedBy = new Map();
const party = a => a?.alliance === "party";
/** Seen by every player's side: a creature hidden on the map or in the turn order, or one some player's heroes can't see, isn't. */
function seen(tok, combat) {
  if (!tok) return false; if (party(tok.actor)) return true;
  if (tok.hidden || combat?.combatants.find(c => c.tokenId === tok.id)?.hidden) return false;
  if (!tok.object || (tok.parent?.tokenVision && !P.avsOn())) return false;   /* this page can't tell: not named */
  return !P.unseenFrom(tok).length;
}
/** Its name as the players may read it: "the" before a plain creature's, none before a hero's, a unique one's or a numbered one's. */
function nameOf(tok) {
  if (party(tok.actor) || tok.actor?.hasPlayerOwner) return tok.name;
  if (tok.playersCanSeeName === false && game.settings.get("pf2e", "metagame_tokenSetsNameVisibility")) return "one of the enemy";
  return tok.actor?.traits?.has?.("unique") || /\d$/.test(tok.name) || /^(the|a|an)\s/i.test(tok.name) ? tok.name : `the ${tok.name}`;
}
const about = (tok, combat) => tok ? { id: tok.id, name: nameOf(tok), seen: seen(tok, combat), foe: !party(tok.actor) } : null;
const tokenOf = (uuid, combat) => { try { const d = uuid ? fromUuidSync(uuid) : null; return d?.documentName === "Token" ? d : d?.documentName === "Actor" ? d.token ?? sceneOf(combat)?.tokens.find(t => t.actorId === d.id && t.actorLink) ?? null : null; } catch { return null; } };
const speaking = m => m.speaker?.token ? game.scenes.get(m.speaker.scene)?.tokens.get(m.speaker.token) ?? null : null;

/** The turn changed, or the fight began or ended: the line for the one that is over, and a new leaf. */
export function onAnnounceTurn(combat, { back = false, over = false } = {}) {
  if (!P.isRunner()) return; const old = turn, c = over ? null : combat.combatant;
  if (old && old.combat === combat.id && old.c === c?.id && old.round === combat.round) return;
  if (old && old.combat === combat.id && !back) tell(combat, old);
  if (!over && !combat.started) return; if (over) { if (old?.combat === combat.id) turn = null; usedBy.delete(combat.id); return; }
  const tok = c?.token; turn = tok && !c.isDefeated && !tok.actor?.isDead && !(tok.actor?.hitPoints?.value <= 0) ? { combat: combat.id, c: c.id, round: combat.round, tok: tok.id, who: about(tok, combat), facts: [], from: { x: tok.x, y: tok.y } } : { combat: combat.id, c: c?.id, round: combat.round, facts: null };
}
function tell(combat, t) {
  if (!on() || !t.facts) return; const tok = sceneOf(combat)?.tokens.get(t.tok), used = usedBy.get(combat.id) ?? {}; usedBy.set(combat.id, used);
  const now = tok ? about(tok, combat) : t.who, facts = [...t.facts]; if (tok && (tok.x !== t.from.x || tok.y !== t.from.y)) facts.push({ k: "move" });
  const who = { ...t.who, seen: t.who.seen && now.seen }; if (facts.some(f => f.k === "attack" || f.k === "cast") && now.seen && !t.hid) who.seen = true;   /* it came out to act, in plain view */
  const line = announce({ who, facts, used, seed: [...combat.id].reduce((n, x) => n + x.charCodeAt(0), 0) }); if (!line) return;
  ChatMessage.implementation.create({ content: `<p class="leb-call" style="margin:0;font-style:italic">${foundry.utils.escapeHTML(line)}</p>`, speaker: { alias: "Announcer" }, flags: { [ID]: { call: { combat: combat.id, round: t.round } } } }).catch(e => console.warn(`${ID} | announcer`, e));
}
/** A blow that came to nothing after it had hit: the one who struck repented (Glimpse of Redemption), and no damage card tells it. */
export function onUnharmed(combat, tok, target) { const t = turn; if (t?.facts && on() && t.combat === combat?.id && tok?.id === t.tok && target) t.facts.push({ k: "none", to: about(target, combat) }); }
/** Every card made while a turn runs: what it tells, if it is the doing of the one whose turn it is. */
export function onAnnounceCard(message) {
  const t = turn; if (!t?.facts || !on() || message.whisper?.length && message.flags?.pf2e?.context?.type !== "damage-taken") return;
  const combat = game.combats.get(t.combat), f = message.flags?.pf2e, c = f?.context; if (!combat || !f) return;
  const tok = speaking(message), mine = tok?.id === t.tok;
  if (c?.type === "damage-taken") { const d = f.appliedDamage, hp = tok?.actor?.hitPoints; if (!tok) return;
    const by = f.origin?.actor, me = sceneOf(combat)?.tokens.get(t.tok)?.actor?.uuid, down = !(hp?.value > 0); if (by && by !== me && tok.id !== t.tok) return;
    if (!d?.updates?.some(u => u.path.endsWith("hp.value"))) { if (!d?.isHealing) t.facts.push({ k: "none", to: about(tok, combat) }); return; }   /* a shield or a resistance took it whole */
    t.facts.push({ k: "hurt", to: about(tok, combat), heal: !!d.isHealing, down: !d.isHealing && down, word: hurtWord({ hp: hp?.value, max: hp?.max }) }); return; }
  if (c?.type === "saving-throw") { const by = c.origin?.actor ?? f.origin?.actor, me = sceneOf(combat)?.tokens.get(t.tok)?.actor?.uuid; if (!tok || (by && by !== me) || mine) return; t.facts.push({ k: "save", out: OUT[c.outcome] ?? 1, to: about(tok, combat) }); return; }
  if (!mine) return;
  if (!seen(tok, combat)) t.hid = true;
  const to = about(tokenOf(c?.target?.token ?? c?.target?.actor, combat), combat), spell = f.origin?.type === "spell" || !!f.casting;
  const named = () => { try { return message.item?.name ?? null; } catch { return null; } };
  if (["attack-roll", "spell-attack-roll"].includes(c?.type)) { t.facts.push({ k: "attack", w: plainItem(named() ?? c.title) || "attack", far: !!c.options?.includes("item:ranged") || !!c.options?.includes("ranged"), out: OUT[c.outcome] ?? 1, to: to ?? { id: null, name: "", seen: false, foe: true } }); return; }
  if (c?.type === "spell-cast" || (spell && !c && f.casting)) { const w = plainItem(named()); if (w) t.facts.push({ k: "cast", w }); return; }
  if (c?.type === "skill-check" && to && c.outcome) { const w = plainItem(c.title) || "a trick"; t.facts.push({ k: "skill", w: /check$/.test(w) ? "a trick" : w, out: OUT[c.outcome] ?? 1, to }); }
}
