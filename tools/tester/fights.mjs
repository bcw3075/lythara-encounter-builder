/* Whole fights, for what only shows across turns and for the baseline: the monsters on Auto with a real thinker (the API route, or a chat that listens),
   the party played by a fixed script. The script is the same every time, so a change in the numbers comes from the monsters. It plays simply on purpose: go to the
   nearest foe it can see, Strike twice, heal whoever is lowest. Runs on Angel's page; the players' rolls, reactions and saves are made on Test Player's page. */
import { sleep } from "./page.mjs";
import { table } from "./table.mjs";

const RUNNER = "lythara-encounter-builder", NS = "world", PLAYER = "Test Player", BRIDGE = "Angel Bridge", PX = 100;
/* the bench's board (host.mjs): open ground west, a wall on x = 21 from y = 5 to 11, a dark room south-west. at: squares */
export const FIGHTS = [
  { id: "undead", why: "Mindless", monsters: [["Skeleton Guard", 5, 6], ["Skeleton Guard", 5, 9], ["Zombie Shambler", 4, 7], ["Zombie Shambler", 4, 11]], party: [[14, 7], [17, 8], [18, 6], [16, 10], [15, 9]] },
  { id: "pack", why: "Animals that hunt together", monsters: [["Wolf", 4, 4], ["Wolf", 4, 8], ["Wolf", 6, 12], ["Wolf", 8, 3]], party: [[14, 7], [17, 8], [18, 6], [16, 10], [15, 9]] },
  { id: "goblins", why: "Cunning skirmishers with a caster, round a wall", monsters: [["Goblin Warrior", 19, 5], ["Goblin Warrior", 19, 10], ["Goblin Commando", 18, 7], ["Goblin Pyro", 17, 8]], party: [[25, 7], [27, 8], [28, 6], [26, 10], [26, 5]] },
  { id: "caster", why: "A caster behind two guards", monsters: [["Grioth Cultist", 4, 7], ["Skeleton Guard", 7, 6], ["Skeleton Guard", 7, 9]], party: [[14, 7], [17, 8], [18, 6], [16, 10], [15, 9]] },
  { id: "brute", why: "Two big monsters", monsters: [["Ogre Warrior", 6, 5], ["Ogre Warrior", 6, 9]], party: [[14, 7], [17, 8], [18, 6], [16, 10], [15, 9]] }
];

export function attachFights(B, { actorOf, party, scene, mend }) {
  const api = game.modules.get(RUNNER).api, F = B.fights = { on: false, stop: false, now: null, done: [], error: null };
  const sq = t => [Math.round(t.x / PX), Math.round(t.y / PX)], far = (a, b) => { const [x, y] = sq(a), [u, v] = sq(b), w = (b.width ?? 1) - 1; return Math.max(Math.max(u - x, x - (u + w), 0), Math.max(v - y, y - (v + w), 0)); };
  const alive = t => t.actor && t.actor.hitPoints?.value > 0 && !t.actor.isDead && !t.actor.hasCondition?.("unconscious");
  const fight = () => game.combats.find(c => c.getFlag(NS, "benchFight")), reqs = c => c?.getFlag(RUNNER, "turns")?.requests ?? {};
  const blocked = (t, [i, j]) => { const from = { x: t.x + PX / 2, y: t.y + PX / 2 }, to = { x: (i + .5) * PX, y: (j + .5) * PX }; return CONFIG.Canvas.polygonBackends.move.testCollision(from, to, { type: "move", mode: "any" }); };
  const seesIt = (t, m) => { try { return !["undetected", "unnoticed"].includes(game.modules.get("pf2e-visioner")?.api?.getVisibility(t.id, m.id)); } catch { return true; } };
  async function go(t, foe, reach) {   /* one Stride: the nearest free square to the foe within Speed, in a line no wall crosses */
    const speed = Math.floor((t.actor.system.movement?.speeds?.land?.value ?? t.actor.attributes?.speed?.value ?? 25) / 5), [x, y] = sq(t), taken = new Set(scene().tokens.contents.filter(o => o.id !== t.id && alive(o)).flatMap(o => { const [a, b] = sq(o), out = []; for (let i = 0; i < o.width; i++) for (let j = 0; j < o.height; j++) out.push(`${a + i},${b + j}`); return out; }));
    let best = null; for (let i = x - speed; i <= x + speed; i++) for (let j = y - speed; j <= y + speed; j++) { const dx = Math.abs(i - x), dy = Math.abs(j - y), cost = Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2); if (cost > speed || i < 1 || j < 1 || i > 28 || j > 18 || taken.has(`${i},${j}`) || blocked(t, [i, j])) continue;
      const d = far({ x: i * PX, y: j * PX }, foe), score = Math.abs(d - reach) * 100 + cost; if (!best || score < best.score) best = { i, j, score }; }
    if (!best || (best.i === x && best.j === y)) return false; await t.update({ x: best.i * PX, y: best.j * PX }, { animate: false }); await sleep(400); return true;
  }
  /** One party member's whole turn. */
  async function partyTurn(c, t) {
    let acts = 3; const slow = t.actor.getCondition?.("slowed")?.value ?? 0, stun = t.actor.getCondition?.("stunned")?.value ?? 0; acts -= Math.min(3, Math.max(slow, stun)); if (!alive(t)) return "down";
    if (t.actor.hasCondition("prone") && acts > 0) { await t.actor.decreaseCondition("prone", { forceRemove: true }); acts--; }
    const role = t.actor.getFlag(NS, "bench"), hurt = scene().tokens.contents.filter(o => o.actor?.getFlag(NS, "bench") && o.actor.type === "character" && o.actor.hitPoints.value < o.actor.hitPoints.max / 2 && far(t, o) <= 6).sort((a, b) => a.actor.hitPoints.value - b.actor.hitPoints.value)[0];
    if (role === "healer" && hurt && acts >= 2 && (t.actor.getFlag(NS, "heals") ?? 0) < 4) { await t.actor.setFlag(NS, "heals", (t.actor.getFlag(NS, "heals") ?? 0) + 1); const D = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"), r = await new D("(1d8+8)[healing]").evaluate(); await hurt.actor.applyDamage({ damage: r, token: hurt }); acts -= 2; }
    let n = 0; for (let k = 0; k < 6 && acts > 0; k++) {
      const foes = scene().tokens.contents.filter(o => o.getFlag(NS, "bench") === "monster" && alive(o) && seesIt(t, o)).sort((a, b) => far(t, a) - far(t, b)), foe = foes[0]; if (!foe) break;
      const has = s => s.type === "strike" && s.ready !== false, S = t.actor.system.actions.filter(has).sort((a, b) => (a.slug === "basic-unarmed") - (b.slug === "basic-unarmed")), melee = S.find(s => !s.item?.isRanged), ranged = S.find(s => s.item?.isRanged), near = role === "guard" || role === "champion" || role === "healer" || !ranged, use = near || far(t, foe) <= 1 ? melee : ranged; if (!use) break;
      if ((near && far(t, foe) > 1) || (!near && far(t, foe) > 12)) { if (!await go(t, foe, near ? 1 : 6)) break; acts--; continue; }
      if (n >= 2) break;
      const out = await B.ask(PLAYER, "strike", { who: t.id, foe: foe.id, slug: use.slug, n }, 25000).catch(e => ({ error: e.message })); n++; acts--; if (out?.error) { F.party.push(`${t.name}: ${out.error}`); break; }
      if (out?.damage) { const m = game.messages.get(out.damage); if (m) await foe.actor?.applyDamage({ damage: m.rolls[0], token: foe, item: m.item, outcome: out.outcome }); }
      for (let q = 0; q < 200 && Object.values(reqs(c)).some(r => r.reaction && !["done", "manual", "stopped", "fled"].includes(r.state) && Date.now() - (r.at ?? 0) < 60000); q++) await sleep(200);
    }
    return "played";
  }
  /* what each holds from the start: fists are always ready, so a sheathed sword would never be used */
  const HELD = { guard: { longsword: 1, "wooden-shield": 1 }, healer: { scimitar: 1 }, sneak: { shortbow: 2 }, caster: { staff: 1 }, champion: { longsword: 1, "steel-shield": 1 } };
  const arm = async a => { const want = HELD[a.getFlag(NS, "bench")] ?? {}; for (const i of a.items.filter(i => i.isOfType?.("weapon", "shield"))) { const h = want[i.slug] ?? 0, has = i.system.equipped?.carryType === "held" ? i.system.equipped.handsHeld : 0; if (h !== has) await i.update({ "system.equipped": h ? { carryType: "held", handsHeld: h } : { carryType: "worn", handsHeld: 0 } }); }
    const ammo = a.items.find(i => i.type === "ammo"), bow = a.items.find(i => i.slug === "shortbow"); if (ammo && bow) { await ammo.update({ "system.quantity": 50 }); if (bow.system.selectedAmmoId !== ammo.id) await bow.update({ "system.selectedAmmoId": ammo.id }); } };   /* no choice of arrows to answer in the middle of a shot */
  /* hit points first: a dying character whose Dying is taken off at 0 HP gets Unconscious and Wounded from PF2e, and stays down through the next fight (seen 2026-12-23) */
  const fresh = async a => { await a.update({ "system.attributes.hp.value": a.system.attributes.hp.max, "system.attributes.hp.temp": 0, [`flags.${NS}.heals`]: 0 });
    for (let k = 0; k < 8; k++) { const gone = a.items.filter(i => ["condition", "effect"].includes(i.type)).map(i => i.id); if (!gone.length) { await sleep(400); if (!a.items.some(i => ["condition", "effect"].includes(i.type))) return; continue; } await a.deleteEmbeddedDocuments("Item", gone).catch(() => {}); }
    throw new Error(`${a.name} can't be made fit again: ${a.items.filter(i => ["condition", "effect"].includes(i.type)).map(i => i.slug)}`); };
  /** One fight to its end. route: "api" or "chat". Answers { score, packets, rounds, end }. */
  async function play(def, { route, rounds }) {
    const old = fight(); if (old) await old.delete({ [RUNNER]: { asked: true } }); const s = scene(); await s.deleteEmbeddedDocuments("Token", s.tokens.contents.filter(t => t.actor?.type === "npc").map(t => t.id));
    const P = party(), T = [];
    for (const [n, a] of P.entries()) { await fresh(a); await mend(a); await arm(a); const t = s.tokens.find(x => x.actorId === a.id); if (t) await t.update({ x: def.party[n][0] * PX, y: def.party[n][1] * PX, hidden: false }, { teleport: true, animate: false }); T.push(t); }
    const M = []; for (const [name, i, j] of def.monsters) { const a = await actorOf(name), [m] = await s.createEmbeddedDocuments("Token", [{ ...(await a.getTokenDocument({ x: i * PX, y: j * PX })).toObject(), sight: { enabled: true }, hidden: false, flags: { [NS]: { bench: "monster" }, [RUNNER]: { run: true, auto: true } } }]); M.push(m); }
    await B.ask(PLAYER, "play", { react: "react", saves: true, foe: M[0].id });
    const c = await Combat.create({ scene: s.id, active: true, flags: { [NS]: { bench: true, benchFight: def.id }, [RUNNER]: { route } } });
    await c.createEmbeddedDocuments("Combatant", [...M, ...T].map(x => ({ tokenId: x.id, sceneId: s.id, actorId: x.actorId }))); await c.rollAll({ messageOptions: { rollMode: "blindroll" } }).catch(() => {}); F.party = []; const packets = {}, stalls = []; await c.startCombat();
    let key = "", since = Date.now(), end = null;
    for (;;) {
      await sleep(250); if (F.stop || B.stopped) { end = "stopped"; break; } const now = fight(); if (!now) { end = "the fight is gone"; break; }
      for (const [id, r] of Object.entries(reqs(now))) if (r.packet && !packets[id]) packets[id] = { packet: JSON.parse(JSON.stringify(r.packet)), who: r.tokenId, round: r.round }; else if (packets[id] && r.plan && !packets[id].plan) packets[id].plan = JSON.parse(JSON.stringify(r.plan));
      if (!M.some(m => s.tokens.has(m.id) && alive(m) && now.combatants.some(c => c.tokenId === m.id))) { end = "the monsters are down or gone"; break; } if (!T.some(alive)) { end = "the party is down"; break; } if (now.round > rounds) { end = `${rounds} rounds`; break; }
      const away = Object.entries(reqs(now)).find(([, r]) => r.state === "fled" && Date.now() - (r.at ?? 0) > 5000); if (away) { const { letGo } = await import(foundry.utils.getRoute(`modules/${RUNNER}/scripts/fight.mjs`)); F.let = (F.let ?? 0) + 1; await letGo(now, away[0]).catch(e => F.party.push(`letting it go: ${e.message}`)); continue; }   /* the GM's own press at the map's edge: "Let them get away" */
      const k = `${now.round}.${now.combatant?.id}`, t = now.combatant?.token; if (k !== key) { key = k; since = Date.now(); F.at = `round ${now.round}, ${t?.name}`;
        if (t && T.some(x => x.id === t.id)) { await partyTurn(now, t).catch(e => F.party.push(`${t.name}: ${e.message}`)); if (fight() && `${fight().round}.${fight().combatant?.id}` === k) await fight().nextTurn(); } }
      else if (Date.now() - since > 150000) { const r = Object.values(reqs(now)).filter(r => r.tokenId === t?.id).at(-1); stalls.push({ at: F.at, state: r?.state ?? null, note: r?.note ?? null }); await now.nextTurn(); }
    }
    const f = fight(), score = f ? api.fight.score(f) : null, turns = f?.getFlag(RUNNER, "turns") ?? {}; const out = { id: def.id, route, end, rounds: f?.round ?? null, score, stalls, party: F.party, packets, uses: turns.apiUse ?? {}, record: turns, fight: f ? { round: f.round, turn: f.turn, current: f.combatant?.id ?? null, order: f.turns.map(c => ({ id: c.id, tokenId: c.tokenId, name: c.name, npc: c.actor?.type === "npc" })) } : null };
    F.last = f?.id ?? null; return out;
  }
  const upload = async (dir, file, data) => { const FP = foundry.applications.apps.FilePicker.implementation; await FP.createDirectory("data", dir).catch(() => {}); await FP.upload("data", dir, new File([JSON.stringify(data)], file, { type: "application/json" }), {}, { notify: false }); };
  /** Several fights in a row. most: stops before the next fight once this much was spent (dollars, from the fights' own record). */
  F.run = async ({ ids = FIGHTS.map(f => f.id), route = "api", rounds = 6, times = 1, runId = `fights-${Date.now().toString(36)}`, most = 3, keep = false } = {}) => {
    if (F.on || B.world.on) return "already running"; Object.assign(F, { on: true, stop: false, done: [], error: null, runId, spent: 0 });
    try { await B.show(); if (game.paused) await game.togglePause(false, { broadcast: true });   /* Auto waits while the game is paused */
      for (let n = 0; n < times; n++) for (const id of ids) { if (F.stop) return "stopped"; if (F.spent >= most) return `stopped at $${F.spent.toFixed(2)}`; const def = FIGHTS.find(f => f.id === id); F.now = `${id} ${n + 1}`; const chat = new Set(game.messages.map(m => m.id)), out = await play(def, { route, rounds });
      F.spent += Object.values(out.uses).reduce((a, u) => a + (u?.cost ?? 0), 0); await upload(`bench-out/${runId}`, `${id}-${n + 1}.json`, out); F.done.push({ id, end: out.end, rounds: out.rounds, stalls: out.stalls, party: out.party, total: out.score?.total ?? null });
      if (!keep) { await fight()?.delete({ [RUNNER]: { asked: true } }); await ChatMessage.deleteDocuments(game.messages.filter(m => !chat.has(m.id)).map(m => m.id)).catch(() => {}); } }
      return "finished"; } catch (e) { F.error = `${e.message} ${(e.stack ?? "").split("\n")[1] ?? ""}`; return F.error; } finally { F.on = false; }
  };
  /** The table of one or more runs, counted by the installed module's card. */
  F.table = async runs => { const FP = foundry.applications.apps.FilePicker.implementation, outs = []; for (const r of [runs].flat()) for (const f of (await FP.browse("data", `bench-out/${r}`, { extensions: [".json"] })).files) outs.push(await (await fetch(`${f}?${Date.now()}`)).json()); const { scoreOf } = await import(foundry.utils.getRoute(`modules/${RUNNER}/scripts/score.mjs`)); return table(outs, scoreOf); };
  F.status = () => ({ on: F.on, run: F.runId, now: F.now, at: F.at, done: F.done.length, spent: F.spent, error: F.error });
}
