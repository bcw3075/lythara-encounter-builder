/* What the table no longer has to do by hand (0.87.10, the live test of 2027-01-01): a hidden creature shows itself when a hero sees it, the other side's saves against a hero's
   spell are rolled, and a hero's weapon damage goes on. All of it on the runner's page; each has its own setting. */
import { ID, gone, isLead, partsOf } from "./builder.mjs";
import { floorsMeet, levelOf } from "./level.mjs";
import { lightsDone } from "./sightmend.mjs";
import { sceneOf, tableParts as P } from "./fight.mjs";
import { besideCover, castBefore, hitOn, savesMade, savesOwed, seenStep } from "./tablelib.mjs";
import { underAll } from "./wishlib.mjs";

const VISIONER = "pf2e-visioner", TOOLBELT = "pf2e-toolbelt", CM = "angel-conditions-manager", sleep = ms => new Promise(r => setTimeout(r, ms));
const on = key => { try { return !!game.settings.get(ID, key); } catch { return false; } };
const party = a => a?.alliance === "party", foe = a => !!a?.isOfType?.("creature") && a.alliance === "opposition";
export function registerTable() {
  const add = (key, name, hint) => game.settings.register(ID, key, { name, hint, scope: "world", config: true, type: Boolean, default: true });
  add("showSeen", "Show hidden monsters when a hero sees them", "With PF2e Visioner's automatic visibility on: a monster you hid appears for everyone as soon as a hero can see it (walls, doors, light and senses count), and a monster no hero has seen yet stays out of the players' turn order until then. Outside a fight only one that comes into sight shows itself, never one you put down hidden in plain view. Hide it again yourself and it stays hidden.");
  add("rollFoeSaves", "Roll the monsters' saves against a hero's spell", "When a hero's spell or ability asks monsters for a save, the save is rolled at once instead of waiting for you to press it.");
  add("applyHeroDamage", "Apply a hero's weapon damage by itself", "When a hero's Strike or elemental blast hits a monster and the damage is rolled, it goes on at once, with PF2e's undo on its card. Spell damage isn't touched.");
  add("coverBeside", "Take Cover beside a foe needs something between", "Take Cover counts against a creature right beside only when something that gives cover lies between the two. It comes back by itself when that creature steps away. Needs PF2e Visioner.");
  add("acceptPlan", "Accept a whole turn", "On Monster Turns a plan gets one button that plays the whole turn and ends it, for monsters whose Auto isn't ticked. The step by step button stays.");
  add("rollEveryone", "One press for everyone's initiative", "Before a fight starts, Monster Turns has one button that rolls initiative for every creature that has none yet, with no windows.");
  add("deadUnder", "Dead tokens under the living", "A creature that dies goes to the bottom of the pile, so the living can be clicked. Brought back, it returns to its place.");
}

/* ---------- Take Cover against a creature right beside (Rhea, 2027-01-01: "only if there is somthing between them that they can use for cover", and not known means no) ---------- */
/** Right beside, and nothing between them that gives cover: what stands between is Visioner's own reading of walls and things, not the Take Cover it holds. */
export function nothingBetween(observer, target) {
  if (!on("coverBeside") || !observer?.object || !target?.object || P.tokenFeet(observer, target, observer.parent) > 5) return false;
  if (!game.modules.get(VISIONER)?.active) return false;
  /* the Take Cover itself stands in Visioner's list of reasons for cover (type "manual-cover") and would answer for the wall: left out of the question */
  try { return !detector || ["none", null, undefined].includes(detector.detectBetweenTokens(observer.object, target.object, { ignoreRuleElementCoverSource: s => s?.type === "manual-cover" })); } catch { return true; }
}
let detector = null;
export const coverReady = async () => { if (game.modules.get(VISIONER)?.active) detector ??= (await import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/cover/auto-cover/CoverDetector.js`)).catch(e => { console.warn(`${ID} | cover`, e); return null; }))?.default ?? null; };
let coverTimer = null, coverLine = Promise.resolve();
export function besideSoon(scene) { if (!P.isRunner() || !on("coverBeside") || !scene || scene.id !== canvas.scene?.id) return; clearTimeout(coverTimer); coverTimer = setTimeout(() => { besideNow(scene); }, 250); }
/** Every pair with a Take Cover on it: its cover stands or not, by where the two are now. Visioner's own record of the Take Cover stays, so it ends as always. */
export function besideNow(scene) { const run = () => beside(scene).catch(e => console.warn(`${ID} | cover beside`, e)); return coverLine = coverLine.then(run, run); }
async function beside(scene) {
  if (!P.isRunner() || !on("coverBeside") || canvas.scene?.id !== scene?.id || !game.modules.get(VISIONER)?.active) return;
  const pairs = []; for (const t of scene.tokens.contents) for (const [k, f] of Object.entries(t.flags?.[VISIONER] ?? {})) {
    if (!k.startsWith("avs-override-from-") || !f?.expectedCover || !(f.coverOnly === true || f.coverOverrideSource === "take_cover_action" || f.source === "take_cover_action")) continue;
    const o = scene.tokens.get(k.slice("avs-override-from-".length)); if (o?.object && t.object) pairs.push([o, t, f.expectedCover]); }
  const now = new Set(pairs.map(([o, t]) => `${o.id} ${t.id}`)), ended = [...held].filter(k => !now.has(k)); held.clear(); for (const k of now) held.add(k);
  if (!pairs.length && !ended.length) return; await coverReady();
  const walking = [...new Set(pairs.flatMap(([a, b]) => [a, b]))].map(t => t.object?.movementAnimationPromise).filter(Boolean); if (walking.length) await Promise.race([Promise.all(walking), sleep(6000)]);
  const store = await import(foundry.utils.getRoute(`modules/${VISIONER}/scripts/stores/cover-map.js`));
  for (const k of ended) { const [o, t] = k.split(" ").map(id => scene.tokens.get(id)); if (o?.object && t?.object && !t.getFlag(VISIONER, `avs-override-from-${o.id}`)) await bare(store, o, t); }
  for (const [o, t, level] of pairs) {
    if (!scene.tokens.has(o.id) || !scene.tokens.has(t.id) || !t.getFlag(VISIONER, `avs-override-from-${o.id}`)) continue;   /* it ended meanwhile */
    const want = besideCover({ bare: nothingBetween(o, t), level }); if (store.getCoverBetween(o.object, t.object) === want) continue;
    if (want === "none") await bare(store, o, t); else await store.setCoverBetween(o.object, t.object, want, { skipTakeCoverTrackingSync: true, takeCover: true });
  }
}
/** The pairs a Take Cover stood on at the last look: when it ends, what is left of its cover goes too. */
const held = new Set();
/** No cover between two: Visioner 8.18.6 writes its list without the entry, which takes nothing out while the observer has another one in it, so the entry is deleted here as well. */
async function bare(store, o, t) {
  if (store.getCoverBetween(o.object, t.object) !== "none") await store.setCoverBetween(o.object, t.object, "none", { skipTakeCoverTrackingSync: true });
  if (o.flags?.[VISIONER]?.cover?.[t.id]) await o.update({ [`flags.${VISIONER}.cover.${t.id}`]: gone() });
}

/* ---------- a hidden creature a hero sees ---------- */
/** A clear line from the hero's middle to the middle of the creature or to one of its corners, drawn in a little. */
function clearLine(p, t) {
  const c = t.object.center, b = t.object.bounds, k = .3, pts = [c, ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => ({ x: c.x + i * b.width * k, y: c.y + j * b.height * k }))];
  const from = { ...p.object.center, elevation: p.elevation ?? 0 };
  return pts.some(q => !P.wallHit("sight", from, { ...q, elevation: t.elevation ?? 0 }, levelOf(p)));
}
/** The hero who sees it now, null, or undefined when it couldn't be told. Visioner's own reckoning of light, senses and distance, and what a Hide, Sneak or stealth start left on the pair; and always a clear line. */
export async function heroSees(tok) {
  const scene = tok.parent; if (!scene?.tokenVision || canvas.scene?.id !== scene.id || !tok.object || !P.avsOn()) return null;
  const tools = await P.avsTools(); if (!tools) return undefined; let unsure = false;
  for (const p of scene.tokens.contents) {
    if (p.hidden || !p.object || !party(p.actor) || !p.actor.isOfType("character") || !(p.actor.hitPoints?.value > 0) || !floorsMeet(p, tok)) continue;
    const o = P.overrideOf(p, tok); if (o && !["observed", "concealed"].includes(o.state)) continue;
    if (!clearLine(p, tok)) continue;
    let st = null; try { st = await tools.vc.calculateVisibilityWithoutOverrides(p.object, tok.object); } catch (e) { unsure = true; console.warn(`${ID} | seen`, e); }
    if (st === "observed" || st === "concealed") return p;
  }
  return unsure ? undefined : null;
}
const lastSeen = new Map(), shownHere = new Set();   /* outside a fight: what the last look said, by token */
let line = Promise.resolve(), timer = null;
/** Hidden by hand: the next look starts as if it had been seen, so it shows itself only when it comes into sight anew. */
export const hidByHand = tok => { lastSeen.set(tok.uuid, true); };
/** Something moved, a door opened, a light changed: look in a moment. */
export function seenSoon(scene) {
  if (!P.isRunner() || !on("showSeen") || !scene || scene.id !== canvas.scene?.id) return;
  clearTimeout(timer); timer = setTimeout(() => { seenNow(scene).catch(() => {}); }, 120);
}
/** One look at a time; a monster's step waits for the one it asks for. */
export function seenNow(scene) { const run = () => look(scene).catch(e => console.warn(`${ID} | seen`, e)); return line = line.then(run, run); }
async function look(scene) {
  if (!P.isRunner() || !on("showSeen") || !scene || canvas.scene?.id !== scene.id || !canvas.ready || !P.avsOn() || !scene.tokenVision || !(await P.avsTools())) return;   /* Visioner's parts not there: nobody counts as unseen */
  const combat = game.combats.find(c => c.started && sceneOf(c)?.id === scene.id) ?? null, before = combat ? null : game.combats.find(c => sceneOf(c)?.id === scene.id && c.combatants.size) ?? null;
  const fight = combat ?? before, inIt = t => fight?.combatants.find(c => c.tokenId === t.id || (t.flags?.pf2e?.troop?.id && c.flags?.pf2e?.troop === t.flags.pf2e.troop.id)) ?? null;
  const all = scene.tokens.contents.filter(t => foe(t.actor) && !down(t) && !(t.actor.hitPoints?.value <= 0) && isLead(t) && t.object && !t.getFlag(ID, "escaped") && !P.isBelow(t) && !(t.hidden && t.getFlag(ID, "startHidden")));
  const todo = all.filter(t => { const c = inIt(t); return c ? c.getFlag(ID, "seen") !== "s" : t.hidden; }); if (!todo.length) return;
  await Promise.race([lightsDone(), sleep(3000)]);
  const walking = scene.tokens.contents.map(t => t.object?.movementAnimationPromise).filter(Boolean); if (walking.length) { await Promise.race([Promise.all(walking), sleep(6000)]); await sleep(100); }
  const start = fresh, anyone = scene.tokens.contents.some(p => !p.hidden && party(p.actor) && p.actor.isOfType("character") && p.actor.hitPoints?.value > 0);
  if (!anyone) lastSeen.clear();   /* nobody here to see anything: what comes into view with the heroes themselves isn't news */
  for (const t of todo) {
    if (!scene.tokens.has(t.id) || canvas.scene?.id !== scene.id) continue;
    const c = inIt(t), by = anyone ? await heroSees(t) : null; if (by === undefined) continue; if (start !== fresh) return;   /* a hero was put down meanwhile: the next look, already asked for, starts anew */
    if (!anyone && !c) continue;
    const seen = !!by, was = lastSeen.get(t.uuid); if (anyone) lastSeen.set(t.uuid, seen);
    if (!c && shownHere.has(t.uuid)) continue;   /* hidden again by a GM after it was shown */
    const s = seenStep({ tokHidden: t.hidden, inFight: c ? { hidden: c.hidden, mark: c.getFlag(ID, "seen") ?? null, begun: !!combat } : null, seen, was }); if (!s) continue;
    if (s.token) { shownHere.add(t.uuid); await scene.updateEmbeddedDocuments("Token", [t, ...partsOf(t)].map(x => ({ _id: x.id, hidden: false }))); }
    if (s.mark === "s") shownHere.add(t.uuid);   /* hidden by a GM later, it stays so after the fight too */
    if (c) await c.update({ [`flags.${ID}.seen`]: s.mark, ...(s.order ? { hidden: false } : s.hide ? { hidden: true } : {}) });
    else if (s.join && combat) await P.bringIn(combat, t);
  }
}
/** A new map, or a hero put on it: what they see already is where the next look starts from (ten goblins hidden in a camp showed themselves the moment the heroes were put at its edge, found by the tester 2027-01-02). */
let fresh = 0;
export const seenFresh = () => { fresh++; lastSeen.clear(); seenSoon(canvas.scene); };
/** A hero's figure put down, or shown by the GM: the heroes start from what they see now. */
export const heroPut = tok => { if (tok.parent?.id === canvas.scene?.id && party(tok.actor) && tok.actor?.isOfType?.("character")) seenFresh(); };

/* ---------- the other side's saves against a hero's spell ---------- */
const saving = new Set(); let saveLine = Promise.resolve();
const tokenOf = uuid => { try { return fromUuidSync(uuid); } catch { return null; } };
const ours = message => message.author?.id === game.user.id || !!message.getFlag(ID, "autoApplied");   /* the runner's own steps roll for themselves */
function owedOn(message) {
  const h = message.flags?.[TOOLBELT]?.targetHelper; if (!h?.saveVariants || !h.targets?.length) return [];
  return savesOwed(h, h.targets.map(tokenOf).filter(t => t?.actor).map(t => ({ id: t.id, uuid: t.uuid, npc: !t.actor.hasPlayerOwner && !party(t.actor), tok: t })));
}
/** The saves standing on the cast card a hero's damage card was rolled from. */
function madeBefore(message) {
  const plain = m => ({ id: m.id, at: m.timestamp, origin: m.flags?.pf2e?.origin?.uuid ?? m.flags?.[TOOLBELT]?.targetHelper?.item ?? null, type: m.flags?.pf2e?.context?.type ?? null, cast: !!m.flags?.pf2e?.casting, rows: !!m.flags?.[TOOLBELT]?.targetHelper?.saveVariants });
  const old = castBefore(plain(message), game.messages.contents.slice(-60).filter(m => m.timestamp > message.timestamp - 600000).map(plain)); if (!old) return [];
  const on = (message.flags?.[TOOLBELT]?.targetHelper?.targets ?? []).map(u => u.split(".").at(-1));
  return savesMade(game.messages.get(old.id)?.flags?.[TOOLBELT]?.targetHelper).filter(id => on.includes(id));
}
/** A hero's card with rows still to roll. The Conditions Manager puts on the damage and the conditions once the saves are in, so only the roll is ours. */
export function onHeroCard(message) {
  if (!P.isRunner() || !on("rollFoeSaves") || saving.has(message.id) || ours(message) || message.flags?.[CM]?.pulse || !party(message.actor) || game.time.serverTime - message.timestamp > 180000 || !owedOn(message).length) return;   /* an old card somebody touches again is left alone */
  saving.add(message.id); const made = new Set(madeBefore(message));
  saveLine = saveLine.then(async () => {
    for (const id of madeBefore(message)) made.add(id);   /* a save made on the cast card comes over with Toolbelt's move: waited for, never rolled a second time (tester, 2027-01-02: Earth's Bile burned twice) */
    const moved = () => { const has = savesMade(game.messages.get(message.id)?.flags?.[TOOLBELT]?.targetHelper); return [...made].every(id => has.includes(id)); };
    for (let w = 0; w < 15000 && game.messages.has(message.id) && !moved(); w += 250) await sleep(250);
    await sleep(1200);   /* the row's other targets, and a save the Conditions Manager rolls itself in an area nobody can see */
    const left = () => { const now = game.messages.get(message.id); return now ? owedOn(now) : []; };
    for (let t = 0; t < 2 && left().length; t++) { await P.rollSaveOnCard(game.messages.get(message.id), left()[0].tok, { moves: true }); for (let w = 0; w < 5000 && left().length; w += 250) await sleep(250); }   /* one press rolls them all, and their results come one by one */
  }).catch(e => console.warn(`${ID} | saves against a hero's spell`, e)).finally(() => { saving.delete(message.id); });
}

/* ---------- a hero's weapon damage ---------- */
export function onHeroHit(message) {
  if (!P.isRunner() || !on("applyHeroDamage") || ours(message) || !party(message.actor)) return;
  const uuid = hitOn(message.flags?.pf2e, message.flags?.[TOOLBELT]?.targetHelper?.targets ?? []), tok = uuid && tokenOf(uuid), roll = message.rolls?.[0];
  if (!tok?.actor || !foe(tok.actor) || tok.actor.hasPlayerOwner || !roll || !(tok.actor.hitPoints?.value > 0)) return;
  hit(message, tok, roll).catch(e => { console.error(`${ID} | a hero's damage`, e); message.update({ [`flags.${ID}.autoApplied`]: false, [`flags.${ID}.heroHit`]: null }).catch(() => {}); });
}
/** Somebody pressed Apply first: PF2e's damage card for that creature, made since. */
const byHand = (message, tok) => game.messages.contents.slice(game.messages.contents.findIndex(m => m.id === message.id) + 1).some(m => m.flags?.pf2e?.context?.type === "damage-taken" && m.speaker?.token === tok.id && m.flags.pf2e.origin?.uuid === message.flags.pf2e.origin?.uuid);
async function hit(message, tok, roll) {
  if (cmMirror(tok.actor)) return;   /* an image may take the blow: the Conditions Manager asks */
  await sleep(1500);   /* the dice come to rest first */
  if (!game.messages.has(message.id) || message.getFlag(ID, "autoApplied") || byHand(message, tok) || !(tok.actor?.hitPoints?.value > 0)) return;
  await message.update({ [`flags.${ID}.autoApplied`]: true, [`flags.${ID}.heroHit`]: tok.name });
  await P.applyFromCard(message, roll, tok);
  if (!Object.keys(message.flags?.[TOOLBELT]?.targetHelper?.saveVariants ?? {}).length) await P.markApplied(message);   /* it takes Toolbelt's rows off: not while a save stands on them */
}
const cmMirror = actor => { try { return !!game.modules.get(CM)?.active && !!game.modules.get(CM).api?.mirrorOf?.(actor); } catch { return false; } };
/** The card says so to the GM, whose Apply buttons stay (for half, double or a second creature). */
export function drawHeroHit(message, html) {
  const who = game.user.isGM && message.getFlag(ID, "heroHit"); if (!who || html.querySelector?.(".leb-hero-hit")) return;
  const box = html.querySelector?.(".message-content"); if (!box) return;
  const p = document.createElement("p"); p.className = "hint leb-hero-hit"; p.textContent = `Already applied to ${who}.`; box.append(p);
}

/* ---------- the dead lie under the living (Rhea, 2027-01-01) ---------- */
const down = t => !!(t.actor?.isDead || t.actor?.statuses?.has?.("dead") || t.parent && game.combats.some(c => c.combatants.some(x => x.tokenId === t.id && x.isDefeated)));
let pile = Promise.resolve();
/** A creature's death or return: its token's own place in the pile, kept on it (`sortWas`) for when it gets up. */
export function deadUnder(actor) {
  if (!P.isRunner() || !on("deadUnder") || !actor?.getActiveTokens) return;
  setTimeout(() => { for (const t of actor.getActiveTokens(true, true)) pile = pile.then(() => layDown(t)).catch(e => console.warn(`${ID} | dead under`, e)); }, 200);
}
async function layDown(t) {
  if (!t.parent?.tokens.has(t.id)) return; const was = t.getFlag(ID, "sortWas");
  if (!down(t)) { if (was != null) await t.update({ sort: was, [`flags.${ID}.sortWas`]: null }); return; }
  if (was != null) return;   /* laid down once: where a GM puts it after that stands */
  const to = underAll(t.sort, t.parent.tokens.contents.filter(x => x.id !== t.id && !down(x)).map(x => x.sort)); if (to !== null) await t.update({ sort: to, [`flags.${ID}.sortWas`]: t.sort });
}

/* ---------- everyone's initiative in one press ---------- */
export const unrolled = combat => on("rollEveryone") && combat && !combat.started ? combat.combatants.filter(c => c.initiative === null && c.actor) : [];
export async function rollEveryone(combat) {
  if (!game.user.isGM) throw new Error("Only a GM can do this.");
  const ids = unrolled(combat).map(c => c.id); if (ids.length) await combat.rollInitiative(ids, { skipDialog: true });
}
