/* Hurt words on enemies (0.87.10; Rhea, 2027-01-01: "make that permanent... always... displayed on enemies"): how hurt a monster looks, in a word, drawn on its token on every page. Never written
   into its name, so no card, log or turn list carries it. A part of the token itself: whoever doesn't see the token doesn't see the word. Two looks (the world setting `hurtWords`): a tag on the
   token's edge, or a coloured word under its name. */
import { ID } from "../builder.mjs";
import { hurtWord } from "../wishlib.mjs";

export function registerHurt() {
  game.settings.register(ID, "hurtWords", { name: "Hurt words on enemies", hint: "How hurt each enemy looks, in a word on its token, for everyone who can see it: Barely Hurt, Seen Better Days, Not Feeling Good, At Death's Door, Dead. No numbers.", scope: "world", config: true, type: String,
    choices: { tag: "A small tag on the token's edge", name: "A colored word under the name", off: "Off" }, default: "tag", onChange: () => drawAllHurt() });
}
const look = () => { try { return game.settings.get(ID, "hurtWords"); } catch { return "off"; } };
/** The word for this token now, or null: only the other side's creatures. */
function wordOf(tok) {
  const a = tok?.actor; if (!a?.isOfType?.("creature") || a.alliance !== "opposition" || a.hasPlayerOwner) return null;
  const hp = a.hitPoints; return hurtWord({ hp: hp?.value, max: hp?.max, dead: !!(a.isDead || a.statuses?.has?.("dead") || (hp?.max > 0 && hp.value <= 0 && !a.hasCondition?.("dying", "unconscious"))) });
}
export function drawHurt(token) {
  if (!token?.document || token.isPreview || token.destroyed) return;
  const how = look(), w = how === "off" ? null : wordOf(token.document), old = token.lebHurt, size = Math.max(11, Math.round(14 * (canvas.dimensions.size / 100)));
  const plate = token.nameplate?.visible ? token.nameplate : null, key = w ? [how, w.key, token.w, token.h, size, plate ? Math.round(plate.y + plate.height) : 0].join() : "";
  if (old && !old.destroyed && old.lebKey === key) { old.visible = !token.detectionFilter; return; }
  if (old && !old.destroyed) old.destroy({ children: true }); token.lebHurt = null; if (!w) return;
  const box = new PIXI.Container(); box.eventMode = "none"; box.lebKey = key;
  const style = foundry.canvas.containers.PreciseText.getTextStyle({ fontSize: size, fill: w.color, strokeThickness: how === "name" ? 3 : 0, dropShadow: how === "name" }), text = new foundry.canvas.containers.PreciseText(w.text, style);
  text.anchor.set(.5, .5);
  if (how === "tag") { const pad = size * .55, W = text.width + pad * 2, H = text.height + 2, g = new PIXI.Graphics();
    g.lineStyle(1.5, Number(`0x${w.color.slice(1)}`), 1).beginFill(0x15110e, .92).drawRoundedRect(-W / 2, -H / 2, W, H, H / 2).endFill(); box.addChild(g); }
  box.addChild(text); box.position.set(token.w / 2, how === "tag" ? token.h - text.height * .35 : (plate ? plate.y + plate.height : token.h + 2) + text.height / 2);
  box.zIndex = 50; box.visible = !token.detectionFilter; token.lebHurt = token.addChild(box);   /* only sensed, not seen: no word */
}
export function drawAllHurt() { for (const t of canvas.tokens?.placeables ?? []) safe(t); }
const safe = t => { try { drawHurt(t); } catch (e) { console.warn(`${ID} | hurt words`, e); } };
export const onTokenDrawn = token => { safe(token); };
/** Its Hit Points, a condition or its side changed: on the next frame, when the actor has worked itself out. */
export function onHurtChange(actor) { if (!actor?.getActiveTokens || !canvas.ready) return; setTimeout(() => { for (const t of actor.getActiveTokens(true)) safe(t); }, 30); }
