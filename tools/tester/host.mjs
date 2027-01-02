/* The tester's engine, on Angel's page (the active GM, not the runner): it arranges a board, lets the module run one short plan, records what really
   changed in Foundry, asks the referee, and goes on to the next case. */
import { boot, guard, inTurn, limit, pressCard, sleep, walk } from "./page.mjs";
import { clearing, condsOf, faceFor, oursToken, runsOn, splitParts, grip } from "./rules.mjs";
import { follower } from "./follow.mjs";
import { CREATURES, casesFor } from "./cases.mjs";
import { judgeCase, noiseOf, oddWords } from "./referee.mjs";
import { attachFights } from "./fights.mjs";
import { attachRounds } from "./rounds.mjs";
import { attachBouts } from "./bouts.mjs";
import { notOwed, handedOver } from "./ledger.mjs";
import { bookOf } from "./report.mjs";
import { attachGrid } from "./grid.mjs";

const RUNNER = "lythara-encounter-builder", NS = "world", BRIDGE = "Angel Bridge", PLAYER = "Test Player", PX = 100, FOLDER = "bench-out";
const PARTY = [["Valeros (Level 1)", "guard"], ["Kyra (Level 1)", "healer"], ["Ezren (Level 1)", "caster"], ["Merisiel (Level 1)", "sneak"], ["Seelah (Level 1)", "champion"]];
/* the board, in squares of 5 ft: an open bright field, a wall that gives standard cover, a dark room */
const COLS = 30, ROWS = 20, SPOT = {
  open: { me: [6, 6], target: [6, 8], others: [[12, 3], [14, 3], [16, 3], [18, 3]] }, far: { me: [6, 6], target: [14, 6], others: [[14, 3], [16, 3], [18, 3], [20, 3]] }, ranged: { me: [6, 6], target: [10, 6], others: [[14, 3], [16, 3], [18, 3], [20, 3]] },
  /* the wall stands on the line x = 21, from y = 5 to y = 11; the monster is just west of it, every one of the party east of it */
  cover: { me: [20, 6], target: [24, 5], others: [[25, 6], [26, 5], [26, 6], [27, 5]] }
}, WALL = [21, 5, 21, 11], NEAR = { "$FAR": [9, 6], "$NEAR": [5, 6] };
/* where a Sneak goes: one square along the wall, or north past its end as far as half the creature's Speed takes it */
const sneakTo = (where, [i, j], speed) => where === "$COVER2" ? [i, j + 1] : [i, j - Math.max(1, Math.min(3, Math.floor(speed / 10)))];

export function attach(B) {
  const api = game.modules.get(RUNNER).api, vis = () => game.modules.get("pf2e-visioner")?.api, W = B.world = { log: [], on: false, findings: [], counts: { cases: 0, stalled: 0 }, groups: {}, handed: {} };
  const names = Object.fromEntries(game.packs.get("pf2e.conditionitems").index.map(i => [i._id, i.name]));
  const say = (...a) => { W.log.push([Date.now(), ...a]); if (W.log.length > 300) W.log.shift(); };
  let other = null; const board = () => game.scenes.find(s => s.getFlag(NS, "bench") === "board"), scene = () => (other && game.scenes.get(other)) || board(), at = ([i, j]) => { const d = scene().dimensions; return { x: d.sceneX + i * PX, y: d.sceneY + j * PX }; };
  const sq = t => { const d = scene().dimensions; return [Math.round((t.x - d.sceneX) / PX), Math.round((t.y - d.sceneY) / PX)]; };

  /* ---------- the board and the party (made once) ---------- */
  B.build = async () => {
    guard();
    let s = scene();
    if (!s) {
      s = await Scene.create({ name: "Bench Proving Ground", width: COLS * PX, height: ROWS * PX, padding: 0, grid: { type: 1, size: PX, distance: 5, units: "ft" }, tokenVision: true, fog: { mode: 0 }, navigation: true,
        environment: { darknessLevel: 1, darknessLock: true, cycle: false, globalLight: { enabled: false } }, flags: { [NS]: { bench: "board" } } });
      const w = (a, b, c, d, more = {}) => ({ c: [a * PX, b * PX, c * PX, d * PX], ...more });
      await s.createEmbeddedDocuments("Wall", [w(...WALL, { sight: 0, light: 0, sound: 0, move: 20, flags: { "pf2e-visioner": { coverOverride: "standard" } } }), w(1, 14, 9, 14), w(9, 14, 9, 19), w(9, 19, 1, 19), w(1, 19, 1, 16), w(1, 15, 1, 14), w(1, 15, 1, 16, { door: 1 })]);
      await s.createEmbeddedDocuments("AmbientLight", [[6, 6], [16, 5], [25, 7], [19, 12]].map(([i, j]) => ({ x: i * PX, y: j * PX, config: { bright: 80, dim: 90, angle: 360 } })));
    }
    const pack = game.packs.get("pf2e.iconics"), idx = await pack.getIndex(), player = game.users.getName(PLAYER);
    let folder = game.folders.find(f => f.type === "Actor" && f.name === "Bench"); folder ??= await Folder.create({ name: "Bench", type: "Actor" });
    for (const [n, role] of PARTY) { if (game.actors.some(a => a.getFlag(NS, "bench") === role)) continue;
      const src = (await pack.getDocument(idx.find(e => e.name === n)._id)).toObject(); delete src._id;
      await Actor.create({ ...src, name: `Bench ${role[0].toUpperCase()}${role.slice(1)}`, folder: folder.id, ownership: { default: 0, [player.id]: 3 }, flags: { ...src.flags, [NS]: { bench: role } } }); }
    await s.activate(); await B.show();
    return { scene: s.id, party: party().map(a => [a.name, a.level, a.items.filter(i => i.system.actionType?.value === "reaction").map(i => i.name)]) };
  };
  /* a table's own sheets may stand in for the bench's (B.table): copies in this world, flagged real1, real2 ... in the order of the seats */
  const real = () => game.actors.filter(a => a.folder?.name === "Bench" && /^real\d$/.test(a.getFlag(NS, "bench") ?? "")).sort((a, b) => a.getFlag(NS, "bench").localeCompare(b.getFlag(NS, "bench")));
  const party = () => B.real ? real() : PARTY.map(([, r]) => game.actors.find(a => a.getFlag(NS, "bench") === r));
  /** Takes off what the tester itself made and this table has no use for; nothing else is ever deleted. `strict`: somebody else's token in the open stops the run. */
  const swept = B.swept = async strict => { const c = clearing(scene().tokens.contents, party().map(a => a?.id)); if (strict && c.stop) throw new Error(c.stop); if (c.gone.length) await scene().deleteEmbeddedDocuments("Token", c.gone); return c; };
  /** Copies of a table's own sheets (their data as the other world gave it) into this world, in the bench's folder and out of any player's list but the tester's. */
  B.enlist = async sheets => { if (B.busy?.()) throw new Error("already running"); if (sheets.length > PARTY.length) throw new Error(`at most ${PARTY.length} sheets`); guard(); { const old = new Set(real().map(a => a.id)), on = scene().tokens.filter(t => old.has(t.actorId)), gone = on.filter(oursToken).map(t => t.id); if (gone.length < on.length) throw new Error(`tokens of the old sheets that the tester didn't make: ${on.filter(t => !oursToken(t)).map(t => t.name).join(", ")}. Take them off first`); if (gone.length) await scene().deleteEmbeddedDocuments("Token", gone); } const folder = game.folders.find(f => f.type === "Actor" && f.name === "Bench"), player = game.users.getName(PLAYER); if (real().length) await Actor.deleteDocuments(real().map(a => a.id));
    for (const [n, src] of sheets.entries()) { const o = { ...src, folder: folder?.id ?? null, ownership: { default: 0, [player.id]: 3 }, flags: { ...src.flags, [NS]: { bench: `real${n + 1}` } } }; delete o._id; await Actor.create(o); } return real().length; };
  /** Who sits at the table: true for the real sheets' copies, false for the bench's five. The others leave the board. */
  B.table = async on => { if (B.busy?.()) throw new Error("already running"); guard(); if (on && real().length < 2) throw new Error("no real sheets in this world"); B.real = !!on; const away = await swept(false); if (away.stop) say("table", away.stop); return party().map(a => [a.getFlag(NS, "bench"), a.level]); };
  B.show = async () => { if (canvas.scene?.id !== scene().id) await scene().view(); for (const p of [BRIDGE, PLAYER]) await B.ask(p, "view", { scene: scene().id }).catch(e => say("view", p, e.message)); };

  /* ---------- the monster ---------- */
  const find = async name => { for (const id of ["pathfinder-monster-core", "pathfinder-monster-core-2", "pathfinder-npc-core", "pathfinder-bestiary", "pathfinder-bestiary-2", "pathfinder-bestiary-3", "pfs-season-1-bestiary", "blog-bestiary"]) { const p = game.packs.get(`pf2e.${id}`), e = p && (await p.getIndex()).find(x => x.name === name && x.type === "npc"); if (e) return p.getDocument(e._id); } return null; };
  const actorOf = async name => { const had = game.actors.find(a => a.getFlag(NS, "benchOf") === name); if (had) return had; const weak = /^weak /.test(name), src = await find(name.replace(/^weak /, "")); if (!src) throw new Error(`No creature named ${name}`);
    const o = src.toObject(); delete o._id; const made = await Actor.create({ ...o, ...(weak ? { name } : {}), folder: game.folders.find(f => f.type === "Actor" && f.name === "Bench").id, flags: { ...o.flags, [NS]: { benchOf: name, bench: "monster", source: src.uuid } }, prototypeToken: { ...o.prototypeToken, ...(weak ? { name } : {}), actorLink: false } }); if (weak) await made.applyAdjustment("weak");   /* PF2e's own weak adjustment, as the GM puts it on the sheet */ return made; };

  /* ---------- a snapshot: what is true now, read from the documents only ---------- */
  const tokens = () => scene().tokens.contents.filter(t => t.actor);
  const cond = i => ({ id: i.id, slug: i.slug, value: i.system.value?.value ?? null, by: i.flags?.pf2e?.grantedBy?.id ?? null, persistent: i.system.persistent?.formula ?? null });
  const snap = () => { const T = tokens(), v = vis();
    return { t: Date.now(), round: fight()?.round ?? 0, turn: fight()?.combatant?.tokenId ?? null, tokens: Object.fromEntries(T.map(t => { const a = t.actor, h = a.system.attributes;
      return [t.id, { id: t.id, name: t.name, actor: a.id, side: a.type === "npc" ? "monster" : "party", sq: sq(t), high: t.elevation ?? 0, w: t.width, hidden: t.hidden, hp: h.hp.value, temp: h.hp.temp || 0, max: h.hp.max, ac: h.ac.value, dead: a.type === "npc" ? a.isDead : !!a.statuses?.has?.("dead"),   /* PF2e calls a hero at 0 without Dying dead too: the very thing C-13 looks for */
        saves: Object.fromEntries(Object.entries(a.saves ?? {}).map(([k, s]) => [k, s?.mod])), perception: a.perception?.dc?.value ?? null, shield: h.shield ? { raised: !!h.shield.raised, hp: h.shield.hp?.value ?? null, hardness: h.shield.hardness ?? null } : null,
        conds: condsOf(a).map(cond), effects: a.itemTypes.effect.map(e => ({ id: e.id, slug: e.slug ?? e.name, name: e.name, expired: !!e.isExpired, dur: { value: e.system.duration?.value ?? null, unit: e.system.duration?.unit ?? null, expiry: e.system.duration?.expiry ?? null }, start: e.system.start?.initiative ?? null, since: e.system.start?.value ?? null, by: e.system.context?.origin?.token?.split(".").pop() ?? null, ...affOf(e) })),
        hardness: Number(a.hardness) || 0, iwr: { immunities: h.immunities.map(plainIwr), weaknesses: h.weaknesses.map(plainIwr), resistances: h.resistances.map(plainIwr) }, traits: [...(a.traits ?? [])],
        uses: usesOf(a), sees: Object.fromEntries(T.filter(o => o.id !== t.id).map(o => { try { return [o.id, v?.getVisibility(t.id, o.id) ?? "observed"]; } catch { return [o.id, null]; } })) }]; })) }; };
  /* a venom's or a disease's place in its stages, as the Conditions Manager keeps it */
  const affOf = e => { const f = e.flags?.["angel-conditions-manager"]?.affliction; const now = (f?.stages ?? []).find(s => s.n === f.stage); return f ? { aff: { stage: f.stage ?? 0, ...(now ? { gives: now.oneOf?.length ? [] : (now.conditions ?? []).map(c => ({ slug: c.slug, value: c.value ?? null })), hurts: !!now.damage?.some(d => !d.persistent) } : {}), last: Math.max(0, ...(f.stages ?? []).map(s => s.n)), seq: f.seq ?? null, dc: f.dc?.value ?? (Number.isFinite(f.dc) ? f.dc : null), turnsLeft: f.turns?.left ?? null, endsIn: f.endsAt == null ? null : f.endsAt - game.time.worldTime, virulent: !!f.virulent, floor: !!f.floor } } : {}; };
  const plainIwr = e => ({ type: e.type, value: e.value ?? null, ...(e.exceptions?.length ? { exceptions: e.exceptions.map(x => x.label ?? x) } : {}), ...(e.doubleVs?.length ? { doubleVs: e.doubleVs.map(x => x.label ?? x) } : {}) });
  const usesOf = a => { const o = { focus: a.system.resources?.focus?.value ?? null };
    for (const i of a.items) { if (i.type === "spellcastingEntry") for (const [k, s] of Object.entries(i.system.slots ?? {})) { if (s.max > 0) o[`slot:${i.id}:${k}`] = s.prepared?.length && i.system.prepared?.value === "prepared" ? s.prepared.filter(p => p.id && !p.expended).length : s.value; }
      else if (i.system.frequency) o[`use:${i.id}`] = i.system.frequency.value; else if (i.type === "spell" && i.system.location?.uses) o[`use:${i.id}`] = i.system.location.uses.value; else if (i.isAmmo || i.type === "ammo" || i.type === "consumable") o[`qty:${i.id}`] = i.quantity; }
    return o; };
  const card = m => { const c = m.flags?.pf2e?.context ?? {}, r = m.rolls ?? [], origin = m.flags?.pf2e?.origin ?? null, cap = f => { try { return f() ?? null; } catch { return null; } };
    return { id: m.id, t: m.timestamp, actor: m.speaker?.actor ?? null, token: m.speaker?.token ?? null, type: c.type ?? (/^Flat check\b/i.test(String(m.flavor ?? "").replace(/<[^>]+>/g, "").trim()) ? "flat-check" : null), outcome: c.outcome ?? null, unadjusted: c.unadjustedOutcome ?? null, dc: c.dc?.value ?? null, dcSlug: c.dc?.slug ?? null, target: c.target?.token?.split(".").pop() ?? null, options: (c.options ?? []).filter(o => /^(target:condition|self:condition|self:cover|target:cover|cover|secret|action:|item:|map:)/.test(o)).slice(0, 60),
      mods: cap(() => (m.flags.pf2e.modifiers ?? []).filter(x => x.enabled).map(x => [x.slug, x.modifier, x.type])), item: cap(() => (origin?.uuid ? fromUuidSync(origin.uuid) : m.item)?.id), itemName: cap(() => (origin?.uuid ? fromUuidSync(origin.uuid) : m.item)?.name), whisper: m.whisper.length > 0, author: m.author?.name, damageTaken: !!m.flags?.pf2e?.appliedDamage, applied: cap(() => { const a = m.flags.pf2e.appliedDamage; return a ? { uuid: a.uuid, healing: !!a.isHealing } : null; }),
      rolls: r.map(x => ({ formula: x.formula, total: x.total, dice: x.dice?.map(d => ({ faces: d.faces, results: d.results.filter(q => q.active).map(q => q.result) })), instances: x.instances?.map(i => ({ type: i.type, total: i.total, persistent: !!i.persistent })) ?? null, degree: x.degreeOfSuccess ?? null })),
      text: (m.flavor + " " + m.content).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600),
      /* what the Conditions Manager wrote on this card as the GM's to do */
      cmLeft: Object.entries(m.flags?.["angel-conditions-manager"]?.spellSaves ?? {}).filter(([, e]) => e && !e.undone).flatMap(([k, e]) => Object.values(e.rows ?? {}).filter(x => ["gm", "rest"].includes(x?.state) && x.text).map(x => ({ token: k.slice(0, 16), degree: e.degree ?? null, name: x.name, text: String(x.text).slice(0, 260) }))) }; };

  /* ---------- the tape: everything that changes while a step runs ---------- */
  let tape = null; const hp = new Map(), put = (k, d) => { tape?.push({ t: Date.now(), k, ...d }); };
  const made = new Set();   /* areas placed on the board while a run was on: a step that stops half way leaves its own behind */
  const hook = (n, f) => B.hooks.push([n, Hooks.on(n, (...a) => { try { f(...a); } catch (e) { console.warn("bench | tape", e); } })]);
  const mine = a => tokens().find(t => t.actor === a || (t.actorLink && t.actorId === a?.id)), hpOf = a => (a?.system?.attributes?.hp?.value ?? 0) + (a?.system?.attributes?.hp?.temp || 0);
  hook("createRegion", (r, _, user) => { if (B.busy?.() && r.parent?.id === scene().id && ["Angel", BRIDGE, PLAYER].includes(game.users.get(user)?.name)) made.add(r.id); });   /* only what our own three accounts placed */
  const areas = async () => { for (const id of [...made]) { if (scene().regions.has(id)) await scene().deleteEmbeddedDocuments("Region", [id]).catch(() => {}); if (!scene().regions.has(id)) made.delete(id); } if (made.size) throw new Error(`${made.size} left`); };
  /** After a run: no fight, no monster, no area of ours, and the party well. Each for itself; what failed is said. */
  B.clear = async () => { const bad = []; for (const [what, f] of [["the fight", () => endFights()], ["the monsters", () => { const l = scene().tokens.filter(t => t.getFlag(NS, "bench") === "monster").map(t => t.id); return l.length && scene().deleteEmbeddedDocuments("Token", l); }],
    ["the areas", areas], ["the walls", () => unwall()], ["the party", () => well()]]) {
      /* somebody else came in: nothing of the world is touched any more. A part that doesn't answer in time: the rest waits for the next run, and the board counts as busy until it has */
      try { guard(); } catch (e) { bad.push(`${what} and what follows (${e.message})`); break; }
      const p = Promise.resolve().then(f); B.clearing = p; p.catch(() => {}).finally(() => { if (B.clearing === p) B.clearing = null; });
      try { await limit(p, 25000, what); } catch (e) { bad.push(what); say("clear", what, e.message); if (e.stall) break; } } return bad; };
  hook("updateActor", a => { const t = mine(a); if (!t) return; const now = hpOf(a), was = hp.get(t.id); hp.set(t.id, now); if (was != null && was !== now) put("hp", { token: t.id, was, now }); });
  B.gone = new Set(); hook("deleteItem", i => { B.gone.add(i.id); });   /* what was really deleted: PF2e's own effect tracker can ask for an ended effect's deletion more than once (seen 2026-12-24) */
  for (const [n, k] of [["createItem", "item+"], ["deleteItem", "item-"], ["updateItem", "item~"]]) hook(n, i => { const t = mine(i.actor); if (t && ["condition", "effect"].includes(i.type)) put(k, { token: t.id, id: i.id, slug: i.slug ?? i.name, type: i.type, value: i.system.value?.value ?? i.badge?.value ?? null }); });
  hook("updateToken", (t, c) => { if (t.parent === scene() && ("x" in c || "y" in c)) put("move", { token: t.id, to: sq(t) }); else if (t.parent === scene() && "elevation" in c) put("high", { token: t.id, to: c.elevation }); });
  hook("createChatMessage", m => put("msg", { id: m.id }));
  /* in a whole fight the damage of a hero's reaction Strike is applied as the GM would, off its own card (B.back: only while a monster's turn runs) */
  hook("createChatMessage", m => { const c = m.flags?.pf2e?.context, t = B.back && m.isDamageRoll && m.author?.name === PLAYER ? scene().tokens.get(c?.target?.token?.split(".").pop()) : null; if (t && t.actor?.type === "npc") H.applyCard(t, { damage: m.id, outcome: c.outcome }).catch(e => say("a reaction's damage", e.message)); });
  /* one press runs a whole power (0.75.0: Pounce is a Stride and a Strike), so its parts are told apart where the fight's record says that one is over and it still runs (stopped there, the later part never began) */
  let watched = null; hook("updateCombat", c => { if (!watched || c !== fight()) return; const now = reqs()[watched.id], p = now?.pos ?? 0; if (now?.state === "running" && p > watched.pos && runsOn(watched.steps, p)) { watched.pos = p; watched.cuts.push({ pos: p, t: Date.now(), mark: tape.length, snap: snap() }); } });
  let followed = null; hook("updateCombat", c => { if (followed && c === fight()) try { followed.saw(); } catch (e) { followed.error ??= e.message; say("follow", e.message); } });
  /* a save rolled from a card's own button is written on that card, with or without a message of its own: judge.mjs counts either, once */
  const variantsOf = m => Object.values(m?.flags?.["pf2e-toolbelt"]?.targetHelper?.saveVariants ?? {}), savesSeen = new Map();
  const newSaves = m => variantsOf(m).flatMap((v, n) => Object.entries(v?.saves ?? {}).flatMap(([token, s]) => { const key = `${m.id}|${n}|${token}`, now = `${s?.value}:${s?.success}`; if (!s?.success || savesSeen.get(key) === now) return []; savesSeen.set(key, now); return [{ key, msg: m.id, token, type: v.statistic ?? null, dc: Number(v.dc) || null, degree: s.success, total: s.value ?? null, die: s.die ?? null, mods: s.modifiers?.map(x => [x.slug ?? x.label ?? null, x.modifier ?? null]) ?? null }]; }));
  for (const m of game.messages) newSaves(m);   /* those already there aren't this case's */
  /* a reroll takes the first one's place */
  hook("updateChatMessage", m => { for (const e of newSaves(m)) { const old = tape?.find(x => x.k === "save" && x.key === e.key); if (old) Object.assign(old, e); else put("save", e); } });

  /* ---------- one case ---------- */
  const fight = () => game.combats.find(c => c.getFlag(NS, "bench")), reqs = () => fight()?.getFlag(RUNNER, "turns")?.requests ?? {};
  const latest = tid => Object.entries(reqs()).filter(([, r]) => r.tokenId === tid && !r.reaction).sort((a, b) => b[1].at - a[1].at).map(([id, r]) => ({ id, ...r }))[0] ?? null;
  const until = async (f, ms, what) => { for (const end = Date.now() + ms; Date.now() < end;) { guard(); if (B.stopped || W.stop) throw new Error("stopped"); const v = f(); if (v) return v; await sleep(100); } const e = new Error(`waited ${ms / 1000} s for ${what}`); e.stall = true; throw e; };
  const quiet = async (ms = 500, most = 12000) => { if (!tape) return sleep(ms); let n = tape?.length ?? 0, since = Date.now(); for (const end = Date.now() + most; Date.now() < end;) { await sleep(100); if ((tape?.length ?? 0) !== n) { n = tape.length; since = Date.now(); } else if (Date.now() - since >= ms) return true; } return false; };

  const put1 = async (list, spots) => { await Promise.all(list.map((t, n) => t.update({ x: at(spots[n]).x, y: at(spots[n]).y, elevation: 0, hidden: false }, { teleport: true, animate: false }))); };
  const mend = async a => { const l = a.itemTypes.shield.filter(i => i.system.hp.value < i.system.hp.max).map(i => ({ _id: i.id, "system.hp.value": i.system.hp.max })); if (l.length) await a.updateEmbeddedDocuments("Item", l); };   /* a shield broken by the last case is rightly never offered to block */
  /* what each holds from the start: fists are always ready, so a sheathed sword would never be used */
  const HELD = { guard: { longsword: 1, "wooden-shield": 1 }, healer: { scimitar: 1 }, sneak: { shortbow: 2 }, caster: { staff: 1 }, champion: { longsword: 1, "steel-shield": 1 } };
  const arm = async a => { const want = HELD[a.getFlag(NS, "bench")] ?? grip(a.items.filter(i => i.isOfType?.("weapon", "shield")).filter(i => i.type === "shield" || /^held/.test(String(i.system.usage?.value ?? ""))).map(i => ({ slug: i.id, shield: i.type === "shield", held: i.system.equipped?.carryType === "held" ? i.system.equipped.handsHeld : 0, hands: /^2|two/.test(String(i.system.usage?.value ?? "").replace("held-in-", "")) ? 2 : 1 }))); for (const i of a.items.filter(i => i.isOfType?.("weapon", "shield"))) { const h = want[i.id] ?? want[i.slug] ?? 0, has = i.system.equipped?.carryType === "held" ? i.system.equipped.handsHeld : 0; if (h !== has) await i.update({ "system.equipped": h ? { carryType: "held", handsHeld: h } : { carryType: "worn", handsHeld: 0 } }); }
    const ammo = a.items.find(i => i.type === "ammo"), bow = a.items.find(i => i.slug === "shortbow"); if (ammo && bow) { await ammo.update({ "system.quantity": 50 }); if (bow.system.selectedAmmoId !== ammo.id) await bow.update({ "system.selectedAmmoId": ammo.id }); } };   /* no choice of arrows to answer in the middle of a shot */
  /** The party whole again, with nothing on it that a case left. */
  const well = async (P = party()) => {
    for (const a of P) { await a.update({ "system.attributes.hp.value": a.system.attributes.hp.max, "system.attributes.hp.temp": 60, "system.resources.reflectedReactions": undefined });   /* first: Dying taken off at 0 HP leaves Unconscious behind */
      for (let k = 0; k < 4; k++) { const gone = a.items.filter(i => i.type === "condition" || i.type === "effect").map(i => i.id); if (!gone.length) break; await a.deleteEmbeddedDocuments("Item", gone, { render: false }).catch(() => {}); }
      if (a.statuses?.has("dead")) await a.toggleStatusEffect("dead", { active: false });   /* a hero who died in a mortal fight */
      await mend(a); await arm(a); await rested(a); } };
  /* spells and focus points as after a night's rest: a fight played again from its seed must have what the first one had */
  const rested = async a => { const up = []; for (const e of a.itemTypes.spellcastingEntry ?? []) { const d = { _id: e.id }; for (const [k, s] of Object.entries(e.system.slots ?? {})) { if (s?.max > 0 && s.value !== s.max) d[`system.slots.${k}.value`] = s.max; const p = s?.prepared; if (Array.isArray(p) && p.some(x => x?.expended)) d[`system.slots.${k}.prepared`] = p.map(x => ({ ...x, expended: false })); } if (Object.keys(d).length > 1) up.push(d); }
    for (const s of a.itemTypes.spell ?? []) { const u = s.system.location?.uses; if (u?.max && u.value !== u.max) up.push({ _id: s.id, "system.location.uses.value": u.max }); } if (up.length) await a.updateEmbeddedDocuments("Item", up);
    const f = a.system.resources?.focus; if (f?.max && f.value !== f.max) await a.update({ "system.resources.focus.value": f.max }); };
  /* c.at (a script's own places by role: me, guard ...), c.also ([name, square, { run }]: other monsters), c.pre.run and c.pre.auto are a script's only */
  /** The bench's fights gone: from the Runner's page, where no question is asked; what is left (that page has no tester, or didn't answer) from this one. */
  async function endFights() { if (!fight()) return; if (!B.bare) await B.ask(BRIDGE, "endFights", { ids: game.combats.filter(c => c.getFlag(NS, "bench")).map(c => c.id) }, 30000).catch(() => {}); for (const x of game.combats.filter(c => c.getFlag(NS, "bench"))) await x.delete({ [RUNNER]: { asked: true } }).catch(() => {}); }
  /* a case's own walls (c.walls: [x0, y0, x1, y1] in squares, then what it doesn't stop, as { move: 0 }), gone before the next one is set up and when the run ends */
  const unwall = async () => { const l = scene().walls.filter(w => w.getFlag(NS, "bench") === "case").map(w => w.id); if (l.length) await scene().deleteEmbeddedDocuments("Wall", l); };
  async function arrange(actor, c) {
    if (B.real && !B.bouts?.on) throw new Error("other sheets sit at the table, and this is written for the bench's five: B.table(false) first"); guard(); await endFights(); await areas().catch(e => say("areas", e.message));
    const s = scene(), b = SPOT[c.board === "open" && c.ranged ? "ranged" : c.board]; await swept(true);
    await unwall(); if (c.walls) await s.createEmbeddedDocuments("Wall", c.walls.map(l => ({ c: l.slice(0, 4).map(n => n * PX), ...(l[4] ?? {}), flags: { [NS]: { bench: "case" } } })));
    const P = party(), have = P.map(a => s.tokens.find(t => t.actorId === a.id)), missing = P.filter((a, n) => !have[n]);
    if (missing.length) await s.createEmbeddedDocuments("Token", await Promise.all(missing.map(async a => { const o = (await a.getTokenDocument({ x: 100, y: 100, sight: { enabled: true } })).toObject(); return { ...o, flags: { ...o.flags, [NS]: { bench: "hero" } } }; })));
    await well(P);
    const wide = Math.max(1, actor.prototypeToken.width), tgt = c.board === "open" && !c.ranged ? [b.me[0], b.me[1] + wide] : b.target;
    await put1(P.map(a => s.tokens.find(t => t.actorId === a.id)), [tgt, ...b.others.slice(0, 3), c.champion ? [tgt[0] + 1, tgt[1]] : b.others[3]].map((q, n) => c.at?.[PARTY[n][1]] ?? q));   /* the champion stands by the one that is hit only where a case asks it */
    const [m] = await s.createEmbeddedDocuments("Token", [{ ...(await actor.getTokenDocument(at(c.at?.me ?? (c.board === "cover" && wide > 1 ? [b.me[0] - wide + 1, b.me[1]] : b.me)))).toObject(), sight: { enabled: true }, hidden: false, flags: { [NS]: { bench: "monster" }, [RUNNER]: { run: c.pre?.run !== false, auto: !!c.pre?.auto } } }]), also = [];
    for (const [n, square, { run = false, auto = false } = {}] of c.also ?? []) also.push((await s.createEmbeddedDocuments("Token", [{ ...(await (await actorOf(n)).getTokenDocument(at(square))).toObject(), sight: { enabled: true }, hidden: false, flags: { [NS]: { bench: "monster" }, [RUNNER]: { run, auto } } }]))[0]);
    await vis()?.clearAllAVSOverrides?.().catch?.(() => {});
    return { m, T: P.map(a => s.tokens.find(t => t.actorId === a.id)), also };
  }
  /* A fight on a map that is already there (def.map: the scene's id): its monsters are the ones the Runner runs on it, used as they stand and never made, renamed or
     deleted here. Only the heroes' tokens are the tester's, and they are taken off again. The map is shown to everybody while the fight runs.
     def.unseen: those the GM has hidden fight too, and show themselves when a hero sees them (0.87.10). */
  async function seat(def) {
    guard(); await endFights(); const s = game.scenes.get(def.map); if (!s) throw new Error("no such map"); if (s.tokens.some(oursToken)) throw new Error("the tester's own tokens are on that map already"); other = s.id; await s.activate(); await B.show();
    const P = party(); await well(P); const d = s.dimensions;
    await s.createEmbeddedDocuments("Token", await Promise.all(P.map(async (a, n) => { const o = (await a.getTokenDocument({ ...at(def.party[n]), sight: { enabled: true } })).toObject(); return { ...o, hidden: false, flags: { ...o.flags, [NS]: { bench: "hero" } } }; })));
    const M = s.tokens.filter(t => t.actor?.type === "npc" && t.getFlag(RUNNER, "run") && (def.unseen || !t.hidden) && t.actor.hitPoints.value > 0); if (!M.length) throw new Error("nobody on that map is the Runner's");
    return { M, T: P.map(a => s.tokens.find(t => t.actorId === a.id)), size: [d.sceneWidth / PX, d.sceneHeight / PX] };
  }
  async function unseat() { const s = other && game.scenes.get(other); if (s) { const l = s.tokens.filter(oursToken).map(t => t.id); if (l.length) await s.deleteEmbeddedDocuments("Token", l); } if (!other) return; other = null; await board().activate(); await B.show(); }
  /** One Stride of a hero toward a foe on such a map, round what stands in the way: { to, via, left } (left: feet still to go), or null. */
  function path(who, foe, reach, speed) {
    const s = scene(), t = s.tokens.get(who), f = s.tokens.get(foe), from = sq(t), end = sq(f), key = q => q.join(), full = new Set(tokens().filter(o => o.id !== who && o.actor.hitPoints?.value > 0).map(o => key(sq(o)))), lie = new Set(tokens().filter(o => o.id !== who).map(o => key(sq(o)))), mid = q => { const p = at(q); return { x: p.x + PX / 2, y: p.y + PX / 2, elevation: 0 }; };
    const d = s.dimensions, W1 = d.sceneWidth / PX, H1 = d.sceneHeight / PX, shut = (a, b) => CONFIG.Canvas.polygonBackends.move.testCollision(mid(a), mid(b), { type: "move", mode: "any" }), near = q => 5 * (Math.max(Math.abs(q[0] - end[0]), Math.abs(q[1] - end[1])) + Math.floor(Math.min(Math.abs(q[0] - end[0]), Math.abs(q[1] - end[1])) / 2)) <= reach;
    /* cheapest way first; feet with every second diagonal counting 10 */
    const seen = new Map([[key(from) + "|0", { q: from, c: 0, odd: 0, back: null }]]), open = [seen.values().next().value]; let goal = null;
    while (open.length) { open.sort((a, b) => a.c - b.c); const n = open.shift(); if (n.done) continue; n.done = true; if (near(n.q) && (n.c === 0 || !lie.has(key(n.q)))) { goal = n; break; }
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { if (!i && !j) continue; const q = [n.q[0] + i, n.q[1] + j]; if (q[0] < 0 || q[1] < 0 || q[0] >= W1 || q[1] >= H1 || full.has(key(q)) || shut(n.q, q)) continue; const slant = i && j, c = n.c + (slant && n.odd ? 10 : 5), odd = slant ? 1 - n.odd : n.odd, k = `${key(q)}|${odd}`, old = seen.get(k); if (old && old.c <= c) continue; const m = { q, c, odd, back: n }; seen.set(k, m); open.push(m); } }
    if (!goal) return null; const way = []; for (let n = goal; n.back; n = n.back) way.unshift(n); let go = way.filter(n => n.c <= speed); while (go.length && lie.has(key(go.at(-1).q))) go = go.slice(0, -1); if (!go.length) return null;
    return { to: go.at(-1).q, via: go.slice(0, -1).map(n => n.q), left: goal.c - go.at(-1).c };
  }
  const give = async (a, list) => { for (const x of list ?? []) { const [slug, v] = Array.isArray(x) ? x : [x, null]; const had = await a.increaseCondition(slug, v ? { value: v } : {}); if (v && had && had.value !== v) await a.increaseCondition(slug, { value: v }); } };

  /** What a request's note says now and didn't before: it grows from step to step. */
  const said = (now, was) => (!now ? null : was && now.startsWith(was) ? now.slice(was.length).trim() || null : now);
  /** The accepted plan's steps, one press at a time, each with what it changed; a power's parts apart, though one press runs them all. */
  async function runSteps(rec, c, m, t) {
    for (let i = 0, guardN = 0; guardN < 8; guardN++) {
      const r = latest(m.id); if (!r || !["ready", "held"].includes(r.state) || (r.pos ?? 0) >= (r.steps?.length ?? 0)) break; i = r.pos ?? 0;
      const step = r.steps[i], S = { i, req: r.id, step: JSON.parse(JSON.stringify(step)), want: c.want?.[i] || null, before: snap(), from: tape.length };
      let q0 = facesFor(c, i, step, m, t, S); for (let k = i + 1; runsOn(r.steps, k); k++) q0 = { ...q0, ...facesFor(c, k, r.steps[k], m, t, S) }; S.faces = q0;
      const w = watched = { id: r.id, pos: i, steps: r.steps, cuts: [] }; await B.ask(BRIDGE, "arm", { q: q0 }); B.q = {}; B.draws = [];
      try {
      const did = await limit(api.fight.doIt(fight(), r.id), 45000, "Do it").then(() => null, e => { if (!e.stall) throw e; return e.message; }); const pressed = new Set();
      const key = q => q ? `${q.id}.${q.state}.${q.pos ?? 0}` : "none", was = key({ ...r });
      if (did) S.stall = did; else try { await until(() => { const q = latest(m.id); standIn(q, S, pressed, c); c.tend?.(); return !q || (key(q) !== was && !["running", "saves", "submitted"].includes(q.state) && !q.go && !q.react) ? true : null; }, 45000, "the step to end"); } catch (e) { if (!e.stall) throw e; S.stall = e.message; }
      S.over = true; await limit(Promise.resolve(S.rolling), 8000, "a save").catch(() => {}); delete S.rolling;
      await quiet(c.calm ?? 700); while (await c.tend?.()) await quiet(c.calm); } finally { watched = null; } const q = latest(m.id);   /* a script's saves are asked on cards of their own, after the step */
      Object.assign(S, { said: said(q?.note, r.note), after: snap(), events: tape.slice(S.from), state: q?.state ?? "gone", pos: q?.pos ?? null, note: q?.note ?? null, newRequest: q?.id !== r.id, claim: JSON.parse(JSON.stringify(reqs()[r.id]?.log?.[i] ?? null)), dice: await B.ask(BRIDGE, "draws"), mine: B.draws.splice(0) });
      for (const e of S.events) if (e.k === "msg") rec.msgs[e.id] = card(game.messages.get(e.id) ?? { flags: {}, rolls: [], whisper: [], flavor: "", content: "" });
      S.asked = await B.ask(PLAYER, "asked").catch(() => []);
      if (c.board === "cover") { const p = await B.ask(PLAYER, "sees", { ids: [m.id] }).catch(() => null); S.playerSees = p?.[m.id] ?? null; }
      rec.steps.push(...splitParts(S, w.cuts, r.steps, reqs()[r.id]?.log, c.want));
      /* pressed, and the module asked for a new plan instead (a follow-up whose hit missed): nothing was done, so there is no step to judge */
      if (c.board === "bout" && !S.stall && S.newRequest && S.state === "requested" && !S.events.length) { (rec.dropped ??= []).push(S); break; }
      rec.steps.push(S); i = S.i; if (S.stall || S.newRequest || S.state !== "ready") break;
    }
  }

  /** Runs one case to its end and answers its record. */
  async function play(name, c) {
    const actor = await actorOf(name), { m, T } = await arrange(actor, c), t = T[0];
    await give(m.actor, c.pre?.me); await give(t.actor, c.pre?.target); if (c.pre?.shield) await game.pf2e.actions.raiseAShield({ actors: [t.actor] }); if (c.pre?.targetHp) await t.actor.update({ "system.attributes.hp.value": c.pre.targetHp, "system.attributes.hp.temp": 0 });
    await quiet(300, 3000); B.errors.length = 0; await B.ask(BRIDGE, "errors"); await B.ask(PLAYER, "errors");   /* what putting the board back caused isn't the module's */
    hp.clear(); for (const x of tokens()) hp.set(x.id, hpOf(x.actor)); tape = [];
    await B.ask(PLAYER, "play", { react: c.react ?? "pass", saves: false, foe: m.id });
    const rec = { id: `${name}/${c.id}`, creature: name, uuid: actor.getFlag(NS, "source"), case: c, me: m.id, target: t.id, party: T.map(x => x.id), steps: [], refusals: [], msgs: {}, names }, start = Date.now();
    const cb = await Combat.create({ scene: scene().id, active: true, flags: { [NS]: { bench: true }, [RUNNER]: { route: "chat" } } });
    await cb.createEmbeddedDocuments("Combatant", [m, ...T].map((x, n) => ({ tokenId: x.id, sceneId: scene().id, actorId: x.actorId, initiative: 30 - n })));
    await cb.startCombat(); await until(() => game.users.activeGM?.isSelf || true, 100, "the GM");
    let r = await until(() => { const q = latest(m.id); return q?.packet || (q && q.state !== "requested") || q?.note ? q : null; }, 25000, "the turn to be asked for");
    rec.packet = r.packet ?? null; rec.first = snap(); rec.asked = { state: r.state, note: r.note ?? null };
    if (!r.packet) { rec.end = "no packet"; return finish(rec, start); }
    rec.labels = r.labels ?? {};
    const lab = id => Object.entries(r.labels ?? {}).find(([, v]) => v === id)?.[0];
    const fill = s => { const o = { ...s, why: "test" }; if (o.target === "$T") o.target = lab(t.id); if (o.target === "$ME") o.target = lab(m.id) ?? r.packet.you.label; if (o.at === "$CORNER") o.at = [sq(t)[0], sq(t)[1] + 1]; if (o.to === "$FOE") o.to = sq(t); if (typeof o.to === "string") o.to = NEAR[o.to] ?? sneakTo(o.to, sq(m), r.packet.you.speed ?? 25); return o; };
    const plan = { requestId: r.id, reason: "A test.", unused: "a test", stay: "a test", noFlank: "a test", noSpell: "a test", noHeal: "a test", steps: c.steps.map(fill) };
    if (c.offer) { rec.end = "offer"; return finish(rec, start); }
    const gen = game.settings.get(RUNNER, "brain")?.generation ?? 0, ans = await api.fight.submitPlan(fight(), r.id, plan, { by: "chat", model: "script", generation: gen });
    rec.plan = plan; rec.answer = ans;
    if (ans.state !== "ready") { rec.end = "refused"; return finish(rec, start); }
    await runSteps(rec, c, m, t); rec.owed = JSON.parse(JSON.stringify(fight()?.getFlag(RUNNER, "turns")?.owed ?? null));
    const last = latest(m.id); rec.end = last?.state ?? "gone"; rec.endNote = last?.note ?? null; rec.windows = { gm: B.answerNow("windows"), bridge: await B.ask(BRIDGE, "windows").catch(() => []) };
    if (rec.windows.bridge.length) await B.ask(BRIDGE, "shut").catch(() => {});
    /* the turn's end: the conditions that change with it */
    const E = { before: snap(), from: tape.length }; if (fight()?.combatant?.tokenId === m.id) { await fight().nextTurn(); await quiet(900); } E.after = snap(); E.events = tape.slice(E.from); for (const e of E.events) if (e.k === "msg") rec.msgs[e.id] = card(game.messages.get(e.id) ?? { flags: {}, rolls: [], whisper: [], flavor: "", content: "" }); rec.turnEnd = E;
    return finish(rec, start);
  }
  B.answerNow = op => op === "windows" ? [...foundry.applications.instances.values()].filter(a => a.hasFrame).map(a => a.title) : null;
  const itemsOf = name => Object.fromEntries((game.actors.find(a => a.getFlag(NS, "benchOf") === name)?.items ?? (other && scene().tokens.getName(name)?.actor?.items) ?? []).filter(i => ["melee", "action", "spell"].includes(i.type)).map(i => [i.id, { name: i.name, type: i.type, slug: i.slug, html: i.system.description?.value ?? "", ...(/@Localize\[/.test(i.system.description?.value ?? "") ? { told: i.system.description.value.replace(/@Localize\[([^\]]+)\]/g, (m, k) => game.i18n.localize(k)) } : {}) /* a glossary power's own words stand elsewhere */, bonus: i.system.bonus?.value == null ? null : i.system.bonus.value + (i.actor?.isWeak ? -2 : i.actor?.isElite ? 2 : 0) /* PF2e adjusts the roll, not the number on the item; its damage it does write there */, ...damageOf(i), ...(i.type === "melee" && i.dealsDamage === false ? { harmless: true } : {}), traits: i.system.traits?.value ?? [], effects: i.system.attackEffects?.value ?? [], save: i.system.defense?.save ?? null, ...(i.type === "action" ? { cost: i.system.actionType?.value === "action" ? i.system.actions?.value ?? null : 0 } : i.type === "spell" && /^[123]$/.test(i.system.time?.value ?? "") ? { cost: Number(i.system.time.value) } : {}) }]));
  /* what its own sheet says it rolls; splash isn't doubled on a critical hit, so an attack with it is left out */
  const damageOf = i => { if (i.type === "melee") { const l = Object.values(i.system.damageRolls ?? {}); return l.length && !l.some(d => d.category === "splash") ? { damage: l.map(d => `${/[-+]/.test(d.damage) ? `(${d.damage})` : d.damage} ${d.damageType}`).join(" + "), lasting: l.filter(d => d.category === "persistent").map(d => d.damage) } : {}; }
    if (i.type !== "spell") return {}; const own = Object.values(i.system.damage ?? {}), h = i.system.heightening, last = own.filter(d => d.category === "persistent").map(d => d.formula); return own.length && !own.some(d => d.category || d.applyMod) && (!h?.type || h.type === "interval") ? { spellDamage: { base: own.map(d => d.formula), rank: i.system.level?.value ?? 1, step: h?.type === "interval" ? { every: h.interval, add: Object.values(h.damage ?? {}) } : null , others: Object.values(i.system.overlays ?? {}).filter(o => Object.values(o.system?.damage ?? {}).some(d => d?.formula)).map(o => ({ base: Object.values(o.system.damage).map(d => d.formula).filter(Boolean), rank: i.system.level?.value ?? 1, step: h?.type === "interval" ? { every: h.interval, add: Object.values(o.system.heightening?.damage ?? h.damage ?? {}) } : null })) }, lasting: last } : { lasting: last }; };
  async function finish(rec, start) { rec.ms = Date.now() - start; rec.errors = { gm: B.errors.splice(0), bridge: await B.ask(BRIDGE, "errors").catch(() => []), player: await B.ask(PLAYER, "errors").catch(() => []) };
    rec.items ??= itemsOf(rec.creature);
    const ids = (tape ?? []).filter(e => e.k === "msg").map(e => e.id).filter(id => game.messages.has(id)); if (ids.length) await ChatMessage.deleteDocuments(ids).catch(() => {}); tape = null; return rec; }

  /* the GM at the table, standing in: rolls a save the module asks for, answers what only a person can. What it had to do is itself counted. */
  function standIn(q, S, pressed, c) {
    if (q?.state === "saves") for (const id of q.log?.[q.pos ?? 0]?.waiting ?? []) if (!pressed.has(id)) { pressed.add(id); if (!S.saves?.includes(id)) S.saves = [...(S.saves ?? []), id];
      const sv = variantsOf(game.messages.get(q.log[q.pos ?? 0]?.cast?.message))[0], tok = scene().tokens.get(id), save = q.steps[q.pos ?? 0]?.save ?? sv?.statistic, dc = Number(sv?.dc) || c.dcFor?.(id, save) || null, mod = tok?.actor?.saves?.[save]?.mod, f = dc != null && mod != null ? faceFor(c.degreeFor?.(id, save, dc) ?? S.want, mod, dc) : null;
      S.saveFace = { dc, mod, save, f };
      /* the player rolls it from their own window: told the face first, then to press */
      if (c.playerSave && tok?.testUserPermission(game.users.getName(PLAYER), "OWNER")) { B.ask(PLAYER, "arm", { q: f ? { "*": [f] } : {} }).then(() => B.ask(PLAYER, "play", { saves: true, keep: true })).catch(e => say("player save", e.message)); continue; }
      /* the runner's page rolls it, so the face goes there (until 2026-12-24 it went to this page, and those saves fell as they liked) */
      /* one after the other, as a GM presses them: while one is rolled the turn isn't waiting for the next, which is then asked again (four at once left three unrolled, 2026-12-24) */
      S.rolling = inTurn(S.rolling, { over: () => S.over, waits: () => { const r = reqs()[q.id]; return r?.state === "saves" && (r.pos ?? 0) === (q.pos ?? 0) && !!r.log?.[r.pos ?? 0]?.waiting?.includes(id); },
        face: () => f ? B.ask(BRIDGE, "add", { faces: [f] }).then(() => sleep(300)) : sleep(300), roll: () => api.fight.rollFor(fight(), q.id, id), again: async e => { say("rollFor", e.message); if (f && !/^not its turn/.test(e.message)) await B.ask(BRIDGE, "drop").catch(() => {}); return sleep(700).then(() => { pressed.delete(id); }); } }); }
  }
  /* the face each stage of a step should show for the degree the case wants: an estimate; the referee judges by the degree really rolled */
  function facesFor(c, i, step, m, t, S) {
    if (c.free) return {};   /* a paid fight: the dice fall as they fall */
    const want = c.want?.[i] || "success", a = m.actor, T = scene().tokens.get(latest(m.id)?.labels?.[step.target] ?? t.id) ?? t, q = {}, ac = T.actor.system.attributes.ac.value;
    if (step.do === "strike") { const s = a.items.get(step.itemId ?? "") ?? a.items.find(x => x.type === "melee" && (x.slug === step.item || x.name === step.itemName)); const n = step.variant ?? 0; q.attack = [faceFor(want, (s?.system.bonus?.value ?? 8) - (s?.system.traits?.value?.includes("agile") ? 4 : 5) * Math.min(n, 2), ac) ?? 10]; }
    else if (step.do === "hide" || step.do === "sneak") { const f = faceFor(want, a.skills?.stealth?.mod ?? 5, Math.max(...party().map(p => p.perception.dc.value))) ?? 10; q["*"] = [f]; }
    else if (step.mode === "check") { const dc = (step.check === "feint" ? T.actor.perception : T.actor.saves?.[{ trip: "reflex", demoralize: "will" }[step.check] ?? "fortitude"])?.dc?.value ?? 15; q["*"] = [faceFor(want, a.skills?.[{ demoralize: "intimidation", feint: "deception" }[step.check] ?? "athletics"]?.mod ?? 5, dc) ?? 10]; }
    else if (step.mode === "swallow") q["*"] = [faceFor(want, (a.skills?.athletics?.mod ?? 5) - 5 * Math.min(step.variant ?? 0, 2), T.actor.saves?.reflex?.dc?.value ?? 15) ?? 10];   /* 0.76.0: a check with the attack penalty */
    else if (step.do === "spell" && step.attack) q["*"] = [faceFor(want, 7, ac) ?? 10];
    if (c.flat) q["own-flat"] = [c.flat.face ?? 12];
    S.faces = q; return q;
  }

  /* ---------- the loop ---------- */
  const sig = f => [f.check, f.creature, f.item ?? "", f.sig ?? ""].join("|");
  B.run = async (name, c) => { const rec = await play(name, c); rec.findings = [...judgeCase(rec), ...oddWords(rec.msgs, rec.owed).map(f => ({ ...f, creature: rec.creature })), ...notOwed(rec.steps, rec.owed, game.modules.get(RUNNER).version, rec.msgs).map(f => ({ ...f, sev: "unsure", creature: rec.creature })), ...handedOver(rec.steps, rec.owed, rec.msgs, game.modules.get(RUNNER).version).map(f => ({ ...f, creature: rec.creature }))]; return rec; };
  const handsOf = (name, s) => game.actors.find(a => a.getFlag(NS, "benchOf") === name)?.itemTypes.weapon.find(w => w.name === s.name)?.system.usage?.value === "held-in-two-hands" ? 2 : 1;   /* the packet names only "one plus" weapons (TF-3) */
  B.offerOf = async name => { const rec = await play(name, { id: "offer", board: "open", steps: [{ do: "none" }], offer: true }), y = rec.packet?.you ?? {}; return { rec, offer: { strikes: (y.strikes ?? []).map(s => ({ ...s, hands: handsOf(name, s) })), holding: y.holding ?? [], abilities: y.abilities ?? [], spells: y.spells ?? [], stealth: y.stealth ?? null } }; };
  const upload = async (file, data) => { const FP = foundry.applications.apps.FilePicker.implementation, dir = `${FOLDER}/${W.runId}`; if (!W.dir) { await FP.createDirectory("data", dir).catch(() => {}); W.dir = dir; } const r = await FP.upload("data", dir, new File([JSON.stringify(data)], file, { type: "application/json" }), {}, { notify: false }); if (!r?.path) throw new Error("the server took no file (too large, or an error it logged)");   /* v14 answers false, nothing or {} when it failed */ };
  /** Has this run's folder a run in it already? Its files would be written over. */
  const taken = id => fetch(foundry.utils.getRoute(`${FOLDER}/${id}/state.json`), { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(10000) }).then(r => r.ok).catch(() => false);
  B.save = async () => upload("state.json", { runId: W.runId, ref: B.ref, at: W.at, list: W.list, counts: W.counts, groups: W.groups, handed: W.handed, stalls: W.stalls, saved: Date.now() }).catch(e => say("save", e.message));
  B.loop = async ({ creatures = CREATURES.map(c => c.name), only = null, runId = `run-${Date.now().toString(36)}`, resume = null, max = Infinity } = {}) => {
    if (B.busy()) return "already running"; guard(); Object.assign(W, { on: true, stop: false, runId, dir: null, at: { creature: 0, case: 0 }, list: creatures, stalls: [], started: Date.now(), ...(resume ?? {}) }); let done = 0;
    try { await B.show();
      for (; W.at.creature < W.list.length; W.at.creature++, W.at.case = 0) { const name = W.list[W.at.creature]; let cases; W.now = name;
        try { const { offer, rec } = await B.offerOf(name); cases = casesFor(offer).filter(c => !only || new RegExp(only).test(c.id)); for (const f of judgeCase(rec)) keep(f, rec); } catch (e) { if (e.message === "stopped" || e.guard) throw e; W.stalls.push([name, "offer", e.message]); W.counts.stalled++; continue; }
        for (; W.at.case < cases.length; W.at.case++) { if (W.stop || B.stopped || done >= max) return "stopped"; const c = cases[W.at.case]; W.now = `${name}/${c.id}`; W.beat = Date.now();
          try { const rec = await B.run(name, c); W.counts.cases++; for (const f of rec.findings) await keep(f, rec); if (done++ % 10 === 0) await B.save(); }
          catch (e) { if (e.message === "stopped" || e.guard) throw e; W.counts.stalled++; if (W.stalls.length < 200) W.stalls.push([name, c.id, e.message]); say("stall", c.id, e.message); await sleep(2000); } } }
      return "finished"; } catch (e) { W.error = e.message; return e.message; } finally { await B.clear(); W.on = false; await B.save(); }
  };
  async function keep(f, rec) { const k = sig(f), g = (f.sev === "handed" ? W.handed : W.groups); if (g[k]) { g[k].n++; g[k].last = rec.id; return; } g[k] = { n: 1, sev: f.sev, first: rec.id, last: rec.id, want: f.want, got: f.got };
    if (f.sev === "fault") await upload(`fault-${Object.keys(W.groups).length}-${f.check}.json`, { finding: f, record: { ...rec, names: undefined } }).catch(e => say("fault file", e.message)); }
  /** Every page to the code of another commit. The fight in hand is stopped first. */
  B.reboot = async ref => { W.stop = true; for (let t = 0; t < 600 && W.on; t++) await sleep(100); for (const p of [BRIDGE, PLAYER]) await B.ask(p, "boot", { ref }, 30000); return boot(ref); };
  /** One run at a time: they share the board, the accounts' settings and the pages. */
  B.busy = () => !!(W.on || B.clearing || B.fights?.on || B.bouts?.on || B.grid?.on);
  B.stop = () => { W.stop = true; return "stopping"; };
  B.status = () => ({ on: W.on, run: W.runId, now: W.now, creature: `${W.at?.creature}/${W.list?.length}`, case: W.at?.case, counts: W.counts, faults: Object.values(W.groups).filter(g => g.sev === "fault").length, unsure: Object.values(W.groups).filter(g => g.sev === "unsure").length, notJudged: Object.keys(W.groups).filter(k => k.startsWith("RIG|")).length, handed: Object.keys(W.handed).length, stalls: W.stalls?.length, beat: W.beat ? Math.round((Date.now() - W.beat) / 1000) : null, minutes: W.started ? Math.round((Date.now() - W.started) / 60000) : null, error: W.error ?? null });
  attachFights(B, { actorOf, party, scene, mend, arm });
  /* what a script of several turns needs (rounds.mjs) */
  const seenBy = async cb => { for (let k = 0; k < 40; k++) { if (await B.ask(BRIDGE, "fighters") === cb.combatants.size) return; await sleep(500); } throw new Error("the Runner's page doesn't see who fights"); };   /* TF-7: a page that reloads as the fight is made never sees them */
  const CM = "angel-conditions-manager", byActor = uuid => tokens().find(t => t.actor.uuid === uuid), xy = square => at(square);
  /** The Conditions Manager's save cards nobody has answered (a venom's, an aura's, a death power's), since the tape began, for creatures a player owns:
      the others' are rolled at once on this page. */
  const saveCards = () => (tape ?? []).filter(e => e.k === "msg").map(e => game.messages.get(e.id)).filter(Boolean).flatMap(m => { const f = m.flags?.[CM] ?? {}, c = f.riderCard ?? f.afflictCard, t = c && byActor(c.actor); if (!t?.actor.hasPlayerOwner || c.used) return [];
    if (f.riderCard || c.kind === "exposed") return [{ card: m.id, token: t.id, type: c.stat, dc: Number(c.dc) }];
    const aff = c.kind === "due" ? t.actor.items.get(c.effect)?.flags?.[CM]?.affliction : null; return aff && aff.seq === c.seq ? [{ card: m.id, token: t.id, type: aff.stat || "fortitude", dc: Number(aff.dc) }] : []; });
  const offers = () => Object.entries(reqs()).filter(([, q]) => q.reaction && !q.reaction.took && ["ready", "requested"].includes(q.state)).map(([id, q]) => ({ id, token: q.tokenId, state: q.state }));
  /* the largest single write to the fight's record, and how large the record is */
  let maxUpdate = 0; hook("updateCombat", (c, ch) => { const f = ch.flags?.[RUNNER]; if (f && c === fight()) maxUpdate = Math.max(maxUpdate, JSON.stringify(f).length); });
  const chosen = new Set();
  /* a focus point, or a slot of it that isn't used up yet */
  const castable = (a, i) => { const need = i.system.cast?.focusPoints ?? 0; if (i.isFocusSpell || need) return (a.system.resources?.focus?.value ?? 0) >= Math.max(1, need); const e = i.spellcasting, s = e?.system?.slots?.[`slot${i.rank}`]; return e?.isInnate ? (i.system.location?.uses?.value ?? 0) > 0 : e?.isPrepared && !e.isFlexible ? !!s?.prepared?.some(x => x.id === i.id && !x.expended) : (s?.value ?? 0) > 0; };
  const H = { PLAYER, BRIDGE, give, quiet, snap, latest, saveCards, sleep,
    setScene: async c => arrange(await actorOf(c.creature), { board: "open", ...c }), token: id => scene().tokens.get(id), 
    setHp: (a, n) => { const max = a.system.attributes.hp.max; return a.update({ "system.attributes.hp.value": Math.min(n, max), "system.attributes.hp.temp": Math.max(0, n - max) }); },   /* more than its maximum: the rest is temporary */
    /* rule elements on a creature for one case (a resistance, a trait), as an effect; null takes them off */
    wear: async (a, rules) => { const old = a.itemTypes.effect.filter(e => e.getFlag(NS, "bench")).map(e => e.id); if (old.length) await a.deleteEmbeddedDocuments("Item", old); if (rules) await a.createEmbeddedDocuments("Item", [{ type: "effect", name: "Bench", flags: { [NS]: { bench: true } }, system: { rules, duration: { value: -1, unit: "unlimited", expiry: null, sustained: false } } }]); },
    clearErrors: async () => { B.errors.length = 0; await B.ask(BRIDGE, "errors"); await B.ask(PLAYER, "errors"); }, tapeOn: () => { hp.clear(); for (const x of tokens()) hp.set(x.id, hpOf(x.actor)); tape = []; },
    mark: () => tape?.length ?? 0, since: n => (tape ?? []).slice(n), keepCards: (rec, events) => { for (const e of events) if (e.k === "msg") rec.msgs[e.id] ??= card(game.messages.get(e.id) ?? { flags: {}, rolls: [], whisper: [], flavor: "", content: "" }); },
    begin: async (ids, route = "chat") => { const cb = await Combat.create({ scene: scene().id, active: true, flags: { [NS]: { bench: true }, [RUNNER]: { route } } }); await cb.createEmbeddedDocuments("Combatant", ids.map((id, n) => ({ tokenId: id, sceneId: scene().id, actorId: scene().tokens.get(id).actorId, initiative: 40 - n }))); if (B.bare) await sleep(4000); else await seenBy(cb); if (game.paused) { game.togglePause(false, { broadcast: true }); W.unpaused = true; } await cb.startCombat(); },
    now: () => fight()?.combatant?.tokenId ?? null, nextUp: () => { const f = fight(); return f.turns[(f.turn + 1) % f.turns.length]?.tokenId ?? null; }, next: async from => { await sleep(900); if (from && fight()?.combatant?.tokenId !== from) return; await limit(fight().nextTurn(), 45000, "the next turn"); await sleep(800); },   /* faster than 1.5 s apart skips turns */
    planned: id => !!scene().tokens.get(id)?.getFlag(RUNNER, "run"), asked: (id, old, tend) => until(() => { tend?.(); const q = latest(id); return q && q.id !== old && (q.packet || q.state !== "requested" || q.note) ? q : null; }, 25000, "the turn to be asked for"),
    submit: (r, steps) => limit(api.fight.submitPlan(fight(), r.id, { requestId: r.id, reason: "A test.", unused: "a test", stay: "a test", noFlank: "a test", noSpell: "a test", noHeal: "a test", steps }, { by: "chat", model: "script", generation: game.settings.get(RUNNER, "brain")?.generation ?? 0 }), 45000, "handing in a plan"),   /* a call of the module that never answers ends this fight, not the night */
    /* Glimpse of Redemption asks the monster to repent or refuse in the middle of its blow: the thinker answers, on any request of the fight, each question once */
    choose: pick => { for (const [id, r] of Object.entries(reqs())) { const c = r?.choice; if (!c || c.answer || !c.angel || chosen.has(`${id}.${c.seq}`)) continue; chosen.add(`${id}.${c.seq}`); const word = pick(); if (!word) continue;   /* nobody answers: on Auto it then refuses by itself (0.77.1) */
      api.fight.submitPlan(fight(), id, { choice: word, reason: "A test.", seq: c.seq }, { by: "chat", model: "script", generation: game.settings.get(RUNNER, "brain")?.generation ?? 0 }).then(a => { if (a?.state !== "chosen") say("choice", id, JSON.stringify(a)); }, e => say("choice", id, e.message)); } },
    runSteps: async (sub, me, t) => { await runSteps(sub, sub.case, scene().tokens.get(me), scene().tokens.get(t)); sub.end = latest(me)?.state ?? "gone"; },
    /* Auto plays and ends the turn by itself, and may first wait for a venom's save (up to 22 s): pressing on before that cuts it off */
    /* the saves a power on Auto waits for (a breath, a Trample): rolled as at the table, by their owner. seen: { pressed, S }, kept by the caller for one turn */
    answerSaves: (id, seen, want) => { const q = latest(id); if (q?.state !== "saves") return; const key = `${q.id}.${q.pos ?? 0}`; if (seen.key !== key) { if (seen.S) seen.S.over = true; Object.assign(seen, { key, pressed: new Set(), S: { want: want() } }); (seen.all ??= {})[key] = seen.S; } standIn(q, seen.S, seen.pressed, { playerSave: true, dcFor: seen.dcFor, degreeFor: seen.degreeFor }); },
    playedOut: async (id, tend, over, asked = {}) => { const seen = { ...asked }, mine = () => fight()?.combatant?.tokenId === id;
      await until(() => { tend?.(); H.answerSaves(id, seen, () => "success"); const q = latest(id); return !mine() || !q || !["ready", "running", "saves", "submitted"].includes(q.state) && !q.go ? true : null; }, 90000, "Auto to play the turn"); over?.();
      await until(() => { tend?.(); return !mine() || latest(id)?.state !== "done" || null; }, 30000, "Auto to end the turn").catch(e => { if (!e.stall) throw e; }); const q = latest(id); return mine() && q?.state === "done" && q.autoEnd && !q.gmEnded && !q.delayed && !q.react && !game.paused ? "stays" : null; },
    /** A turn on Auto, watched from before its plan is handed in: each step with what it changed (follow.mjs). stop() ends it and answers it. */
    follow: (who, id) => { const pause = 1000 * (Number(game.settings.get(RUNNER, "autoPause")) || 0), F = followed = follower({ id, snap, pause, busy: from => { const l = saveCards(), ids = l.length ? new Set(tape.slice(from).map(e => e.id)) : null; return l.some(c => ids.has(c.card)); }, tape: () => tape ?? [], read: () => { const q = reqs()[id]; return { q: q ? { id, ...q } : null, last: latest(who), mine: fight()?.combatant?.tokenId === who }; } }), timer = setInterval(() => { try { if (B.stopped) return clearInterval(timer); F.tick(); } catch (e) { F.error ??= e.message; say("follow", e.message); } }, 100), stop = F.stop;
      F.stop = () => { clearInterval(timer); if (followed === F) followed = null; return stop(); }; return F; },
    subRecord: (rec, r, me, c) => ({ id: rec.id, creature: rec.creature, case: c, me, target: rec.roles.guard, party: PARTY.map(([, x]) => rec.roles[x]), names, items: rec.items ??= itemsOf(rec.creature), labels: { ...Object.fromEntries(Object.entries(fight()?.getFlag(RUNNER, "turns")?.labels ?? {}).map(([id, l]) => [l, id])), ...r.labels, ...c.labels }, packet: r.packet, asked: { state: r.state, note: r.note ?? null }, first: snap(), steps: [], refusals: [], msgs: rec.msgs }),
    ac: t => t.actor.system.attributes.ac.value, agile: S => !!S.item?.traits?.has?.("agile"), 
    /* a player's creature is moved from their page, any other from this one */
    move: (t, square, via = []) => t.actor.hasPlayerOwner ? B.ask(PLAYER, "walk", { id: t.id, to: xy(square), via: via.map(xy) }) : walk(t.id, xy(square), via.map(xy)),
    seat, unseat, path, sees: (ids, by) => B.ask(PLAYER, "sees", { ids, by }), labelOf: id => fight()?.getFlag(RUNNER, "turns")?.labels?.[id] ?? null,
    hurt: async (t, n, type) => { const D = CONFIG.Dice.rolls.find(r => r.name === "DamageRoll"); await t.actor.applyDamage({ damage: await new D(`${n}[${type}]`).evaluate(), token: t }); if (t.actor?.type === "npc" && !(t.actor.system.attributes.hp.value > 0)) await sleep(2000); },   /* what it does as it dies is said a moment later */
    /* a fallen hero's own things: nothing in its hands though something fell from them; and the question the Conditions Manager asks its player at its turn */
    arm, emptyHanded: a => !a.items.some(i => i.isOfType?.("weapon", "shield") && i.system.equipped?.carryType === "held") && a.items.some(i => i.isOfType?.("weapon") && i.system.equipped?.carryType === "dropped"),
    recoveryCard: id => { const u = scene().tokens.get(id)?.actor?.uuid; return game.messages.contents.findLast(m => (r => r && r.actor === u && !r.rolled && (r.round ?? fight()?.round) === fight()?.round)(m.flags?.["angel-conditions-manager"]?.recoveryTurn))?.id ?? null; },
    heal: (t, n) => t.actor.applyDamage({ damage: -n, token: t }),
    applyCard: async (t, hit) => { const m = game.messages.get(hit.damage); if (m && !hit.twice && (hit.times ?? 1) === 1 && await H.ownHit(m, t)) return; if (m) await t.actor.applyDamage({ damage: hit.twice ? m.rolls[0].alter(2, 0) : (hit.times ?? 1) !== 1 ? m.rolls[0].alter(hit.times, 0) : m.rolls[0], token: t, item: m.item, outcome: hit.outcome }); },
    /* a sheet that isn't the bench's: which of the known powers it can really use */
    real: () => !!B.real,
    can: (a, p) => p.kind === "spell" ? a.items.some(i => i.type === "spell" && i.system.slug === p.slug && !!i.spellcasting && (i.isCantrip || castable(a, i))) : p.kind === "blast" ? a.itemTypes.action.some(i => i.slug === p.slug) : p.kind === "impulse" ? a.items.some(i => i.type === "feat" && i.slug === p.slug) : p.kind === "shield" ? !!a.heldShield : !!a.skills?.[p.skill] && (!p.attack || a.skills[p.skill].rank > 0),
    /* what the fight tells the GM on its own window (a reaction taken, somebody still inside a fallen monster) */
    told: () => Object.values(reqs()).filter(q => q.reaction).map(q => String(q.note ?? "")).filter(Boolean),
    /* what one creature is to another in Visioner, set as the GM sets it. Its public call refuses "unnoticed" (8.15.7): only its stealth initiative puts that on, the way it is done here */
    seen: async (o, t, state) => {
      if (state === "unnoticed") { const { default: avs } = await import(`${location.origin}/modules/pf2e-visioner/scripts/chat/services/infra/AvsOverrideManager.js`), a = canvas.tokens.get(o), b = canvas.tokens.get(t); await avs.setPairOverrides(a, new Map([[t, { target: b, state, detectionState: "undetected", awarenessState: "unnoticed", coverState: "none", hasCover: false, hasConcealment: true }]]), { source: "encounter_stealth_initiative" }); }
      else await vis()?.setVisibility(o, t, state);
      await sleep(500); const got = vis()?.getVisibility(o, t); if (got !== state) throw new Error(`${state} was asked of Visioner and it says ${got}`); },
    leave: async t => { if (!oursToken(t)) throw new Error(`${t.name} isn't the tester's token`); await scene().deleteEmbeddedDocuments("Token", [t.id]); await sleep(1500); },   /* taken off the map by the GM */
    offers, closed: id => until(() => !["ready", "requested", "running"].includes(reqs()[id]?.state) || null, 25000, "the reaction to be done"),
    /* a card's button, on the newest card that has it: false when none has */
    pressLast: async label => { for (const e of (tape ?? []).filter(x => x.k === "msg").reverse()) { if (await pressCard(e.id, label, 0)) return true; } return false; },
    press: (id, which) => limit(which === "skip" ? api.fight.skipReaction(fight(), id) : api.fight.doReaction(fight(), id), 45000, "a reaction"),
    finish: async rec => { rec.windows = { gm: B.answerNow("windows"), bridge: await B.ask(BRIDGE, "windows").catch(() => []) }; if (rec.windows.bridge.length) await B.ask(BRIDGE, "shut").catch(() => {}); return finish(rec, rec.started ?? Date.now()); },
    noise: noiseOf,
    /* once the Conditions Manager has asked every save it is about to ask (its own word for it, since 0.14.8) */
    settled: async () => { await Promise.race([game.modules.get("angel-conditions-manager")?.api?.asksSettled?.(), sleep(5000)]); },
    loop: async (list, run, { runId = `scripts-${Date.now().toString(36)}`, from = 0 } = {}) => { if (B.busy()) return "already running"; guard(); if (!game.users.activeGM?.isSelf) return "this page isn't the active GM, so its dice wouldn't be the monsters'"; Object.assign(W, { on: true, stop: false, runId, dir: null, at: { creature: 0, case: from }, list: list.map(c => `${c.creature}/${c.id}`), stalls: [], ...(from ? {} : { groups: {}, handed: {}, counts: { cases: 0, stalled: 0 } }), started: Date.now(), error: null });
      try { await B.show(); for (; W.at.case < list.length; W.at.case++) { if (W.stop || B.stopped) return "stopped"; W.now = W.list[W.at.case]; W.beat = Date.now();
        try { const rec = await run(list[W.at.case]); W.counts.cases++; B.book.script(list[W.at.case], rec); for (const f of rec.findings) await keep(f, rec); } catch (e) { if (e.message === "stopped" || e.guard) throw e; W.counts.stalled++; W.stalls.push([W.now, e.message]); say("stall", W.now, e.message); await sleep(2000); } if (W.at.case % 5 === 4) await B.save(); }
        return "finished"; } catch (e) { W.error = e.message; return e.message; } finally { await B.clear(); W.on = false; await upload("report.json", B.book.out()).catch(() => {}); if (W.unpaused) { game.togglePause(true, { broadcast: true }); W.unpaused = false; } await B.save(); } },
    api, W, guard, upload, taken, say, fighting: () => !!fight(), round: () => fight()?.round ?? 0, reqsOf: id => Object.entries(reqs()).filter(([, r]) => r.tokenId === id).map(([k, r]) => ({ id: k, state: r.state, note: r.note ?? null, reaction: !!r.reaction, at: r.at })),
    /* paid fights (the API route): what was spent, who thinks for whom, and why nobody does */
    uses: () => Object.values(fight()?.getFlag(RUNNER, "turns")?.apiUse ?? {}), pickModel: (ids, m) => limit(api.fight.route.pick(scene(), ids, m), 45000, "choosing the model"), wake: id => limit(api.fight.route.wake(fight(), id), 45000, "waking the API"), request: id => ({ ...reqs()[id] }),
    apiNote: () => { const n = game.settings.get(RUNNER, "apiNote"); return n?.state && (n.launch ?? "") === String(game.world?.lastPlayed ?? "") ? { state: n.state, reason: n.reason ?? "" } : null; },
    owed: () => fight()?.getFlag(RUNNER, "turns")?.owed ?? null, meter: () => { const o = { flagBytes: JSON.stringify(fight()?.flags?.[RUNNER] ?? {}).length, maxUpdate, effects: tokens().reduce((n, t) => n + (t.actor?.itemTypes.effect.length ?? 0) + (t.actor?.itemTypes.condition.length ?? 0), 0) }; maxUpdate = 0; return o; },
    checkPlan: (r, steps) => limit(api.fight.checkPlan(fight(), r.id, { reason: "A test.", unused: "a test", stay: "a test", noFlank: "a test", noSpell: "a test", noHeal: "a test", steps }), 45000, "checking a plan"), giveUp: id => limit(api.fight.playMyself(fight(), id), 45000, "giving a turn up"), mend,
    endFight: endFights,
    /* ten at a time: a hundred at once froze the Runner's page (2026-12-24) */
    sweep: async ids => { const mine = ids.filter(id => game.messages.has(id)); while (mine.length) { await ChatMessage.deleteDocuments(mine.splice(0, 10)).catch(() => {}); if (mine.length) await sleep(1500); } },
    tapeOff: () => { tape = null; }, versions: () => Object.fromEntries([["core", game.version], ["pf2e", game.system.version], ...[RUNNER, "angel-conditions-manager", "pf2e-visioner", "pf2e-toolbelt"].map(id => [id, game.modules.get(id)?.active ? game.modules.get(id).version : null]), ["natures", (k => game.settings.settings.has(k) ? game.settings.get(RUNNER, "useNatures") ? "on" : "off" : null)(`${RUNNER}.useNatures`)]]),   /* 0.79.0: whether a monster is told its nature */
    /** Done on a line of "Left for you", by the function its button calls. */
    letGo: id => limit(import(new URL(foundry.utils.getRoute(`modules/${RUNNER}/scripts/fight.mjs`), location.origin).href).then(m => m.letGo(fight(), id)), 45000, "letting it go"),
    pressDone: key => limit(import(new URL(foundry.utils.getRoute(`modules/${RUNNER}/scripts/fight.mjs`), location.origin).href).then(m => m.closeOwed(fight(), key, "done")), 45000, "pressing Done"), paused: () => game.paused,
    /** The world's pause put back as it was, and the tape off. */
    clear: () => B.clear(), rest: async () => { tape = null; if (W.unpaused) { await game.togglePause(true, { broadcast: true }); W.unpaused = false; } },
    /* each target's degree on a spell's card, from where Toolbelt keeps it */
    savesOn: id => { const f = game.messages.get(id)?.flags?.["pf2e-toolbelt"]?.targetHelper ?? {}, out = {}, look = o => { if (!o || typeof o !== "object") return; for (const [k, v] of Object.entries(o)) { const d = v?.success ?? v?.outcome ?? v?.degreeOfSuccess; if (scene().tokens.has(k) && d != null) out[k] = typeof d === "number" ? ["criticalFailure", "failure", "success", "criticalSuccess"][d] : d; else look(v); } }; look(f); return out; },
    itemsOf, heroOf: a => ({ name: a.name, level: a.level ?? null, strikes: (a.system.actions ?? []).filter(x => x.type === "strike").map(x => ({ slug: x.slug, name: x.item?.name ?? null, ready: !!x.ready, ranged: !!x.item?.isRanged, bonus: x.totalModifier ?? null, traits: x.item?.system?.traits?.value ?? [], damage: x.item?.system?.damage ? { dice: x.item.system.damage.dice, die: x.item.system.damage.die, type: x.item.system.damage.damageType } : null, runes: x.item?.system?.runes ? { potency: x.item.system.runes.potency, striking: x.item.system.runes.striking } : null })) }), handled: f => { const g = f.sev === "handed" ? W.handed : W.groups, k = sig(f), had = !!g[k]; g[k] ??= { n: 0, sev: f.sev, first: f.where, want: f.want, got: f.got }; g[k].n++; g[k].last = f.where; return !had; } };
  /** PF2e's roll windows off for the tester's two accounts while it plays, and back as they were after. */
  /* back on means on: what stood there before may itself be a stopped run's "off" (Test Player's was, 2026-12-25) */
  B.dialogs = async back => { const U = ["Angel", PLAYER].map(n => game.users.getName(n)), K = ["showCheckDialogs", "showDamageDialogs"], S = "flags.pf2e.settings";
    for (const u of U) await u.update(Object.fromEntries(K.map(k => [`${S}.${k}`, !!back]))); };
  /* a monster's save on a player's spell: the GM's own press on that target's row of the card */
  /* since 0.87.10 the Runner puts a hero's weapon damage on and rolls the monsters' saves by itself: waited for, as a table would, and pressed only when it doesn't come (said so then) */
  const helps = key => { try { return !!game.settings.get(RUNNER, key); } catch { return false; } };
  H.ownHit = async (m, t) => { if (!helps("applyHeroDamage") || !["weapon", "melee", "shield", "action", "feat"].includes(m.flags?.pf2e?.origin?.type) || !(t.actor.hitPoints?.value > 0)) return false;
    const taken = () => game.messages.contents.slice(game.messages.contents.findIndex(x => x.id === m.id) + 1).some(x => x.flags?.pf2e?.context?.type === "damage-taken" && x.speaker?.token === t.id);
    for (let k = 0; k < 7000; k += 200) { if (taken()) { await sleep(300); return true; } await sleep(200); } B.unhelped = [...(B.unhelped ?? []), { what: "damage", card: m.id, token: t.id }]; say("the Runner didn't put a hero's damage on", m.id, t.name); return false; };
  H.ownSave = async (card, id) => { if (!helps("rollFoeSaves") || !(id in Object.fromEntries((game.messages.get(card)?.flags?.["pf2e-toolbelt"]?.targetHelper?.targets ?? []).map(u => [u.split(".").pop(), 1])))) return false;
    for (let k = 0; k < 9000; k += 200) { if (H.savesOn(card)?.[id]) return true; await sleep(200); } B.unhelped = [...(B.unhelped ?? []), { what: "save", card, token: id }]; say("the Runner didn't roll a save", card, H.token(id)?.name); return false; };
  H.rollSave = async (card, id) => { if (await H.ownSave(card, id)) return true; const rows = () => [...document.querySelectorAll(`[data-message-id="${card}"] a[data-action="roll-save"]`)], find = () => { const l = rows(), t = H.token(id); return l.find(x => (x.closest("[data-target-uuid], [data-token-id], .pf2e-toolbelt-target-row, .target")?.outerHTML ?? "").includes(id)) ?? l.find(x => x.closest("li, .row, div")?.textContent.includes(t?.name)) ?? (l.length === 1 ? l[0] : null); };
    for (let t = 0; t < 3000 && !find(); t += 100) await sleep(100); const b = find(); if (!b) return false; b.click(); await sleep(1200); return true; };
  H.limit = limit; H.fight = fight; H.reqPath = id => `flags.${RUNNER}.turns.requests.${id}`; H.flagPath = `flags.${RUNNER}`; H.active = () => !!game.users.activeGM?.isSelf; H.request = id => reqs()[id] ?? null; H.skill = (t, s) => s === "perception" ? t.actor.perception.mod : t.actor.skills?.[s]?.mod ?? 0; H.dcOf = (t, s) => s === "stealth" ? t.actor.skills.stealth.dc.value : t.actor.saves[s].dc.value;
  /* a monster's own basic action as a GM plays it: the token selected, the foe targeted, PF2e's action */
  /** Takes a condition off for a case. One that an effect put on ("Grabbed by Dire Wolf") is locked by it in PF2e, so the effect goes, and the condition with it. */
  H.takeOff = async (actor, slug) => {
    const all = () => actor.itemTypes.condition.filter(c => c.slug === slug), by = new Set(all().map(c => c.flags?.pf2e?.grantedBy?.id).filter(id => actor.items.get(id)?.type === "effect"));
    if (by.size) await actor.deleteEmbeddedDocuments("Item", [...by]);
    if (all().length) await actor.decreaseCondition(slug, { forceRemove: true });
    if (all().length) throw new Error(`${slug} would not come off`);
  };
  H.byHand = async (t, p, foe, face) => { canvas.tokens.get(t.id).control({ releaseOthers: true }); canvas.tokens.setTargets(foe ? [foe.id] : [], { mode: "replace" }); B.q = face ? { "*": [face] } : {}; B.stage = null; const go = p.kind === "shield" ? game.pf2e.actions.raiseAShield({ actors: [t.actor] }) : game.pf2e.actions.get(p.slug).use({ actors: [t.actor] }); await Promise.race([go, sleep(15000).then(() => { throw new Error(`${p.id} wasn't rolled in 15 s (a window that waits?)`); })]); await sleep(800); canvas.tokens.setTargets([], { mode: "replace" }); };
  B.book = bookOf(H);
  attachRounds(B, H); attachBouts(B, H); attachGrid(B, H);
  return B;
}
