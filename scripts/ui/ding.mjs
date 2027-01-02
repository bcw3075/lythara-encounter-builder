/* The turn ding (0.52.0; Rhea, 2026-12-05, after a game: "Build a small one into our mod"). A player hears a sound when their own character's turn
   begins, and a softer one when it is next, with a line in the corner saying so. Only on a player's page (a GM owns every creature), only for a
   character that player owns, and each browser can switch it off (the client setting "turnDing"). Nothing is posted to chat. */
import { ID } from "../builder.mjs";
import { tone } from "./tones.mjs";

const SETTING = "turnDing", ASK = "askTone";
/* the creature last up on this page, by fight (0.53.0): a write that keeps the same creature up plays nothing again */
const lastUp = new Map();
export function registerDing() {
  game.settings.register(ID, SETTING, { name: "Turn sound", hint: "Ring two bells when your character's turn begins, and a softer one when it is next (this browser only).", scope: "client", config: true, type: Boolean, default: true });
  game.settings.register(ID, ASK, { name: "Question sound", hint: "Three quick high bells when you are asked something in a fight: a reaction, or a save to roll (this browser only).", scope: "client", config: true, type: Boolean, default: true });
}
/** A question for this player has come up: a reaction, a choice, a save to roll. Once for several at the same moment. */
let rang = 0;
export function askDing() { try { if (game.user.isGM || Date.now() - rang < 1200 || !game.settings.get(ID, ASK)) return; rang = Date.now(); tone("ask"); } catch (e) { console.warn(`${ID} | question sound`, e); } }
/** Pure: whose turn it is and who is next among `order` (combatants in turn order: { id, mine, out }), from the turn index.
 *  Answers { now } when the current one is mine, else { next } when the next one still in the fight is mine, else null. */
export function dingFor(order, turn) {
  if (!Array.isArray(order) || !order.length || !Number.isInteger(turn) || turn < 0 || turn >= order.length) return null;
  const cur = order[turn]; if (cur?.hid) return null;   /* 0.87.10: nobody hears that someone unseen is up */
  if (cur?.mine && !cur.out) return { now: cur.id };
  for (let k = 1; k < order.length; k++) { const x = order[(turn + k) % order.length]; if (x.out || x.hid) continue; return x.mine ? { next: x.id } : null; }
  return null;
}
/** Called on every fight update: plays the ding once per turn on a player's page. */
export function onTurnDing(combat, change) {
  try {
    if (game.user.isGM || !combat?.started || !("turn" in (change ?? {}) || "round" in (change ?? {}))) return;
    if (!game.settings.get(ID, SETTING)) return;
    if (combat !== game.combat && !combat.active) return;   /* a fight on another scene stays quiet (review) */
    const skip = !!game.settings.get("core", "combatTrackerConfig")?.skipDefeated, me = game.user.id;
    /* mine: the player is named as its owner (not the world's default ownership) and it isn't another player's own character (review) */
    const own = c => (c.actor?.ownership?.[me] ?? c.token?.baseActor?.ownership?.[me]) === CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER && !game.users.some(u => u.id !== me && !u.isGM && u.character && u.character.id === (c.token?.baseActor?.id ?? c.actorId));
    const order = combat.turns.map(c => ({ id: c.id, name: c.name, mine: own(c), out: skip && !!c.isDefeated, hid: !!c.hidden }));
    /* 0.53.0 (EB-35): once per creature up, never by `combat.turn`, which moves in mid-turn when initiative changes; a Delay's second turn (another creature up between) dings again (review 9) */
    const up = `${combat.round}|${combat.combatant?.id ?? combat.turn}`; if (lastUp.get(combat.id) === up) return; lastUp.set(combat.id, up); if (lastUp.size > 50) lastUp.clear();
    const d = dingFor(order, combat.turn); if (!d) return;
    const who = order.find(x => x.id === (d.now ?? d.next))?.name ?? "your character";
    tone(d.now ? "turn" : "next");
    ui.notifications.info(d.now ? `It's ${who}'s turn.` : `${who} is up next.`);
  } catch (e) { console.warn(`${ID} | turn ding`, e); }
}
