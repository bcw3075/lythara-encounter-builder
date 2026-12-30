/* The part of the tester every page runs: the guard, the dice, the mailbox between pages and what a page can be asked to do. Nothing here judges. */
import { mix, seeded, uniformFor } from "./rules.mjs";

const NS = "world", KEY = "bench", RUNNER = "lythara-encounter-builder";
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** One more save after those already being rolled: its face goes in only when the turn waits for this very creature, and nothing is rolled once the step is over. */
export const inTurn = (before, { over, waits, face, roll, again }) => Promise.resolve(before).then(async () => { if (over()) return; if (!waits()) throw new Error("not its turn to be rolled yet"); await face(); if (!over()) await roll(); }).catch(e => over() ? null : again(e));
/** Whose reaction a window asks for: its heading names them ("Your reaction: Seelah ..."), the words after it may name somebody else first. */
export const askedOf = (text, list) => list.find(t => new RegExp(`^\\s*Your reaction:\\s*${t.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "i").test(text)) ?? list.find(t => text.includes(t.name)) ?? null;
/** How far a melee attack reaches: 5 feet, 10 with the reach trait, more where the trait says so (Player Core, Reach). */
export const reachOf = item => { const t = (item?.system?.traits?.value ?? []).map(String), n = t.map(x => /^reach-(\d+)$/.exec(x)?.[1]).find(Boolean); return n ? Number(n) : t.includes("reach") ? 10 : 5; };
/** Something outside the tester, waited for only so long: a write or a call that never answers must not hang a run nobody is watching. */
export const limit = (p, ms, what) => { let id; return Promise.race([p, new Promise((_, no) => { id = setTimeout(() => no(Object.assign(new Error(`${what} didn't answer in ${ms / 1000} s`), { stall: true })), ms); })]).finally(() => clearTimeout(id)); };

/** The tester only ever runs in PF2 Test, and stops when anyone but its own three accounts is there. Called before every write. */
export const ACCOUNTS = ["Angel", "Angel Bridge", "Test Player"];
export function guard() {
  if (game.world.id !== "pf2-test" || !["PF2 Test", "PF2 Test (private copy)"].includes(game.world.title)) throw Object.assign(new Error("The tester runs in PF2 Test only."), { guard: true });
  const other = game.users.find(u => u.active && !ACCOUNTS.includes(u.name)); if (other) throw Object.assign(new Error("Someone else is in the world: the tester stopped."), { guard: true });
}

/** A creature moved as its player moves it: dragged along, so the module and the other mods see a real move and not a script's. */
export async function walk(id, to, via = []) {
  if (game.paused) throw new Error("the game is paused");
  const t = canvas.tokens.get(id)?.document; if (!t) throw new Error("not on this page's map");
  return t.move([...via, to].map(q => ({ x: q.x, y: q.y, elevation: t.elevation, action: "walk" })), { method: "dragging" });
}
/** A chat card's own button, pressed. `card`: a message's id. Answers false when the card has no such button. */
export async function pressCard(card, label, wait = 3000) {
  const find = () => [...document.querySelectorAll(`[data-message-id="${card}"] button, [data-message-id="${card}"] a[data-action]`)].find(b => b.textContent.trim().startsWith(label) && !b.disabled);
  for (let t = 0; t < wait && !find(); t += 100) await sleep(100);
  const b = find(); if (!b) return false; b.click(); return true;
}

/** The boot (boot.js) is kept in a macro, so a page can be started, or moved to newer code, by naming a commit. */
export const boot = ref => new (Object.getPrototypeOf(async function () {}).constructor)("REF", game.macros.getName("bench:boot").command)(ref);

export function start({ ref = "" } = {}) {
  guard();
  const B = { ref, errors: [], draws: [], stages: [], q: {}, stage: null, off: [], hooks: [] };
  const on = (name, fn) => { const id = Hooks.on(name, (...a) => { try { return fn(...a); } catch (e) { console.warn("bench |", e); } }); B.hooks.push([name, id]); };

  /* ---- errors this page shows ---- */
  const note = (kind, text) => { if (B.errors.length < 400) B.errors.push({ t: Date.now(), kind, text: String(text).slice(0, 300) }); };
  const from = e => { const l = String((e.error ?? e.reason)?.stack ?? "").split("\n").filter(x => /^\s*at /.test(x)).slice(0, 5).map(x => x.trim().replace(/https?:\/\/[^/]+/, "")); return l.length ? `\n${l.join("\n")}` : ""; }, onErr = e => note("error", `${e.message ?? e.reason?.message ?? e.reason}${from(e)}`), was = console.error;
  window.addEventListener("error", onErr); window.addEventListener("unhandledrejection", onErr);
  console.error = (...a) => { note("console", a.map(x => x?.message ?? (typeof x === "string" ? x : "")).join(" ")); was.apply(console, a); };
  B.off.push(() => { window.removeEventListener("error", onErr); window.removeEventListener("unhandledrejection", onErr); console.error = was; });

  /* ---- the dice: the next d20 of a stage shows the face asked for; every other die, and every modifier and degree, is Foundry's and PF2e's own ----
     The number is given through CONFIG.Dice.randomUniform for that one die, and the page's own source is put back at once. */
  /* a fight played from a seed: while B.rand is there every die nobody chose a face for comes from it, so the same seed rolls the same. One wrapper, put on once
     and taken off as the tester quits: two rolls at the same moment could otherwise leave it behind. */
  const base = CONFIG.Dice.randomUniform, dice = () => B.rand ? B.rand() : base(); CONFIG.Dice.randomUniform = dice; B.rand = null; B.seed = (s, who) => { B.rand = s == null ? null : seeded(mix(s, who)); };
  B.off.push(() => { B.rand = null; if (CONFIG.Dice.randomUniform === dice) CONFIG.Dice.randomUniform = base; });
  const Die = foundry.dice.terms.Die, roll = Die.prototype.roll;
  Die.prototype.roll = async function (...a) {
    const take = this.faces === 20 ? (B.q[B.stage]?.length ? B.stage : B.q["*"]?.length ? "*" : null) : null;
    if (take == null) { const r = await roll.apply(this, a); if (this.faces === 20) B.draws.push({ stage: B.stage, face: r?.result, set: false, ...(B.rand ? { seed: true } : {}) }); return r; }
    const face = B.q[take].shift(), real = CONFIG.Dice.randomUniform; let used = false;
    CONFIG.Dice.randomUniform = () => { if (used) return real(); used = true; CONFIG.Dice.randomUniform = real; return uniformFor(face); };
    try { const r = await roll.apply(this, a); B.draws.push({ stage: B.stage, face: r?.result, want: face, set: true }); return r; } finally { CONFIG.Dice.randomUniform = real; }
  };
  B.off.push(() => { Die.prototype.roll = roll; });
  on(`${RUNNER}.step`, stage => { B.stage = stage; B.stages.push(stage); });   /* returns nothing: `false` would stop the step */

  /* ---- a player at the table: answers the module's own windows by their real buttons, as told (`play`), and keeps what it was asked ---- */
  B.asked = []; B.play = { react: "pass", saves: false };
  if (!game.user.isGM) {
    on(`${RUNNER}.reactionPrompt`, d => { if (d?.t !== "ask") return;
      const mine = (d.list ?? []).filter(x => (x.users ?? []).includes(game.user.id)); if (!mine.length) return;
      B.asked.push({ t: Date.now(), kind: "reaction", key: d.key, list: mine.map(x => ({ token: x.token ?? null, slug: x.slug, reaction: x.reaction, words: x.words ?? null })) }); });
    /* the reaction's own Strike, made as a player makes it: the monster targeted, the first melee Strike of whoever the window is about */
    /* the second window says only "Make your Reactive Strike now": it is for whoever the first one named */
    let asker = null; const mine = () => canvas.tokens.placeables.filter(t => t.actor?.isOwner && t.actor.type === "character"), named = text => askedOf(text, mine());
    const strikeBack = async text => { const foe = canvas.tokens.get(B.play.foe), who = named(text) ?? asker ?? mine().sort((a, b) => a.document.distanceTo?.(foe.document) - b.document.distanceTo?.(foe.document))[0];
      foe.setTarget(true, { releaseOthers: true }); const near = a => { const r = reachOf(a.item), d = who.distanceTo?.(foe, { reach: r }) ?? who.document.distanceTo?.(foe.document, { reach: r }); return d == null || d <= r; };
      const s = who.actor.system.actions.find(a => a.type === "strike" && a.ready && !a.item?.isRanged && near(a)); if (!s) { B.asked.push({ t: Date.now(), kind: "out of reach", token: who.id }); return; }   /* "if it's in your reach", says the window: then only Done is pressed */
      const seen = new Set(game.messages.map(m => m.id)), r = await s.variants[0].roll({}), d = r?.degreeOfSuccess ?? r?.options?.degreeOfSuccess ?? null; if (!B.play.hits || d == null || d < 2) return;   /* a written case judges the attack alone; in a whole fight its damage is rolled too, and the bridge's page applies it */
      await (d === 3 ? s.critical({}) : s.damage({})); for (let k = 0; k < 40 && !game.messages.contents.some(m => !seen.has(m.id) && m.isDamageRoll); k++) await sleep(100); };
    const timer = setInterval(() => { for (const w of document.querySelectorAll(".leb-rx, .leb-save")) {
      if (w.dataset.bench || (w.classList.contains("leb-rx") && B.play.react === "wait") || (w.classList.contains("leb-save") && !B.play.saves)) continue; const buttons = [...w.querySelectorAll("footer button, .form-footer button")]; if (!buttons.length) continue; w.dataset.bench = "1";
      const save = w.classList.contains("leb-save");
      const text = (w.innerText ?? "").replace(/\s+/g, " ").slice(0, 400); if (!save) asker = named(text) ?? asker; const pick = save ? buttons.find(b => b.dataset.action === "roll") : B.play.react === "pass" ? buttons.find(b => /^(pass|done)/.test(b.dataset.action)) : buttons.find(b => /^react/.test(b.dataset.action) && (B.play.react === "react" || new RegExp(B.play.react, "i").test(b.innerText))) ?? buttons.find(b => /^(done|ok)$/.test(b.dataset.action)) ?? buttons.find(b => b.dataset.action === "pass") ?? buttons[0];
      const doneAfter = pick?.dataset.action === "done" && /attack|Strike/.test(text) ? strikeBack : null;
      B.asked.push({ t: Date.now(), kind: "window", text, buttons: buttons.map(b => b.innerText.trim()), pressed: pick?.innerText.trim() ?? null }); setTimeout(async () => { try { await doneAfter?.(text); } catch (e) { B.errors.push({ t: Date.now(), kind: "bench", text: `the stand-in's own Strike: ${e.message}` }); } pick?.click(); }, 300); } }, 250);
    B.off.push(() => clearInterval(timer));
  }

  /* ---- the mailbox: Angel's page asks through its own user's flag, the page asked answers through its own ---- */
  const asks = {
    arm: ({ q }) => { B.q = q ?? {}; B.stage = null; B.draws = []; B.stages = []; return true; },
    seed: ({ s }) => { B.seed(s, game.user.name); return true; },
    /* one more face behind those already there: a save the module's own page is about to roll */
    add: ({ faces }) => { (B.q["*"] ??= []).push(...faces); return true; },
    /* the last face added, when the save it was for wasn't rolled after all: nobody else may get it */
    drop: () => { B.q["*"]?.pop(); return true; },
    draws: () => { const out = { draws: B.draws, stages: B.stages, left: Object.values(B.q).flat().length }; B.q = {}; return out; },
    errors: () => B.errors.splice(0),
    endFights: async ({ ids = null } = {}) => { const c = game.combats.filter(x => x.flags?.[NS]?.[KEY] && (!ids || ids.includes(x.id)));   /* asked late, it must not end the next fight */ for (const x of c) await x.delete(); return c.length; },   /* from the runner's page no Save or Discard is asked */
    fighters: () => game.combats.find(x => x.flags?.[NS]?.[KEY])?.combatants.size ?? 0,
    windows: () => [...foundry.applications.instances.values()].filter(a => a.options?.window?.frame !== false && a.hasFrame).map(a => a.title).concat(Object.values(ui.windows ?? {}).map(w => w.title)),
    /* what a case left open is closed, so it is reported once and not by every case after it */
    shut: async () => { const l = [...foundry.applications.instances.values()].filter(a => a instanceof foundry.applications.api.DialogV2); for (const a of l) await a.close().catch(() => {}); return l.length; },
    /* drawn as itself: a hidden creature is only an outline there (Foundry's detectionFilter), which is right: its square is known */
    /* a hero just selected can be told it sees nobody, though a foe stands beside it, and that stays so until its sight is worked out anew: a whole paid charge was lost to it (2026-12-30). So "nobody" is asked three times. A map this page doesn't show answers null */
    sees: async ({ ids, by = null }) => {
      const look = () => Object.fromEntries((ids ?? []).map(id => { const t = canvas.tokens.get(id); if (t) { t.renderFlags.set({ refreshVisibility: true }); t.applyRenderFlags(); } return [id, t ? !!t.visible && !t.detectionFilter : null]; }));
      let seen = null; for (let k = 0; k < (by ? 3 : 1); k++) { if (by) { const me = canvas.tokens.get(by); if (k) { me?.release(); await sleep(200); } me?.control({ releaseOthers: true }); me?.initializeVisionSource?.(); canvas.perception.update({ initializeVision: true, refreshVision: true, refreshLighting: true }); await sleep(500 + 400 * k); } seen = look(); if (Object.values(seen).some(Boolean)) break; }
      return seen; },
    view: async ({ scene }) => { if (canvas.scene?.id !== scene) await game.scenes.get(scene)?.view(); return canvas.scene?.id; },
    play: ({ keep, ...d }) => { Object.assign(B.play, keep ? {} : { hits: false }, d); if (!keep) B.asked = []; return B.play; }, asked: () => B.asked.splice(0),
    /* a party member's Strike in a whole fight (fights.mjs) or a script (rounds.mjs, `only`: no damage rolled): the player targets, rolls, and on a hit rolls the damage */
    strike: async ({ who, foe, slug, n, only = false }) => { const t = canvas.tokens.get(who), f = canvas.tokens.get(foe); if (!t || !f) throw new Error("not on this page's map"); f.setTarget(true, { releaseOthers: true });
      const s = t.actor.system.actions.find(a => a.type === "strike" && a.slug === slug), r = await s.variants[Math.min(n, s.variants.length - 1)].roll({}), d = r?.degreeOfSuccess ?? r?.options?.degreeOfSuccess ?? null; if (only || d == null || d < 2) return { degree: d };
      const seen = new Set(game.messages.map(m => m.id)); await (d === 3 ? s.critical({}) : s.damage({})); for (let k = 0; k < 40; k++) { const m = game.messages.contents.findLast(m => !seen.has(m.id) && m.isDamageRoll); if (m) return { degree: d, outcome: d === 3 ? "criticalSuccess" : "success", damage: m.id }; await sleep(100); } return { degree: d }; },
    /* a party member's own power, used as its player uses it: the targets marked, then the action or the spell of its own sheet. Answers the card it posted */
    act: async ({ who, kind, slug, targets = [], face = null, n = 0, again = false }) => { const t = canvas.tokens.get(who); if (!t) throw new Error("not on this page's map"); const seen = new Set(game.messages.map(m => m.id)), a = t.actor; canvas.tokens.setTargets(targets, { mode: "replace" }); t.control({ releaseOthers: true }); B.q = face ? { "*": [face] } : {}; B.stage = null;
      if (kind === "shield") { const old = a.itemTypes.effect.filter(e => e.slug === "effect-raise-a-shield").map(e => e.id); if (old.length) await a.deleteEmbeddedDocuments("Item", old);   /* PF2e's own action lowers a shield that is up */
        await game.pf2e.actions.raiseAShield({ actors: [a] }); }
      else if (kind === "spell") { const sp = a.itemTypes.spell.find(s => s.slug === slug && s.spellcasting); if (!sp) throw new Error(`no ${slug} on the sheet`); if (again) { const s = await fromUuid("Compendium.pf2e.actionspf2e.Item.3f5DMFu8fPiqHpRg").catch(() => null); if (s?.slug === "sustain") await new s.constructor(s.toObject(), { parent: a }).toMessage(); await sleep(800); for (const m of game.messages) seen.add(m.id); await sp.toMessage(); }   /* kept up: the Sustain action from the sheet, then the spell shown again for this round's save and dice */ else await sp.spellcasting.cast(sp, { rank: sp.rank }); }
      else if (kind === "blast") { const item = a.itemTypes.action.find(i => i.slug === slug); if (!item) throw new Error(`no ${slug} on the sheet`);
        /* the aura first (Channel Elements): without it PF2e refuses the blast */
        if (!a.rollOptions?.all?.["self:effect:kinetic-aura"]) { const from = a.items.find(i => i.slug === "channel-elements")?.system?.selfEffect?.uuid, e = from ? (await fromUuid(from))?.toObject() : null; if (!e) throw new Error("no kinetic aura to put on"); await a.createEmbeddedDocuments("Item", [e]); for (let k = 0; k < 30 && !a.rollOptions?.all?.["self:effect:kinetic-aura"]; k++) await sleep(100); }
        const EB = new game.pf2e.ElementalBlast(a), c = EB.configs[0], how = { element: c.element, damageType: (c.damageTypes.find(x => x.selected) ?? c.damageTypes[0]).value, melee: false }, r = await EB.attack({ ...how, mapIncreases: n }), d = r?.degreeOfSuccess ?? r?.options?.degreeOfSuccess ?? null; if (!r) throw new Error("PF2e refused the blast"); if (d >= 2) await EB.damage({ ...how, outcome: d === 3 ? "criticalSuccess" : "success" }); await sleep(600);
        return { card: game.messages.contents.find(m => !seen.has(m.id) && m.speaker?.token === who)?.id ?? null }; }
      else if (kind === "impulse") { const item = a.items.find(i => i.type === "feat" && i.slug === slug); if (!item) throw new Error(`no ${slug} on the sheet`); await item.toMessage(); }
      else await game.pf2e.actions.get(slug).use({ actors: [a] });
      for (let k = 0; k < 30; k++) { const m = game.messages.contents.find(m => !seen.has(m.id) && m.speaker?.token === who); if (m) return { card: m.id }; if (kind === "shield") break; await sleep(100); } return { card: null }; },
    /* a button of a card, by its action's name: PF2e's own damage and variant buttons */
    cardButton: async ({ card, action, nth = 0, link = null }) => { const find = () => document.querySelectorAll(`[data-message-id="${card}"] ${link ?? `[data-action="${action}"]`}`)[nth]; for (let t = 0; t < 3000 && !find(); t += 100) await sleep(100); const b = find(); if (!b) throw new Error(`the card has no ${action} button`); b.click(); return true; },
    walk: ({ id, to, via }) => walk(id, to, via),
    /* the die is drawn before the next card is pressed, or the two would swap faces */
    pressCard: async ({ card, label, q }) => { B.q = q ?? {}; B.stage = null; const done = await pressCard(card, label); for (let k = 0; done && k < 40 && B.q["*"]?.length; k++) await sleep(100); return done; },
    waiting: () => !!document.querySelector(".leb-rx"), reload: () => { setTimeout(() => location.reload(), 600); return true; },
    boot: ({ ref: r }) => boot(r),   /* newer code on this page, without a call from outside */
    cards: ({ ids }) => (ids ?? []).map(id => { const m = game.messages.get(id); return { id, visible: !!m?.visible }; })
  };
  B.answer = async (op, data) => { if (!asks[op]) throw new Error(`no ${op}`); return asks[op](data ?? {}); };
  let last = null;
  on("updateUser", async (u, change) => {
    const m = change?.flags?.[NS]?.[KEY]; if (!m || u.name !== "Angel" || u.isSelf) return;
    const mail = u.getFlag(NS, KEY); if (mail?.to !== game.user.name || mail.seq === last) return; last = mail.seq;
    let out; try { guard(); out = { ok: true, value: await B.answer(mail.op, JSON.parse(mail.data ?? "{}")) }; } catch (e) { out = { ok: false, error: e.message }; }
    await game.user.setFlag(NS, KEY, { seq: mail.seq, out: JSON.stringify(out) });
  });
  /** Ask another page (from Angel's page only). One question at a time: each page has one place for a question and one for an answer. */
  let seq = 0, line = Promise.resolve();
  B.ask = (...a) => { const mine = line.then(() => askNow(...a)); line = mine.catch(() => {}); return mine; };
  const askNow = async (to, op, data = {}, wait = 15000) => {
    if (B.bare && to === "Angel Bridge") return null;   /* that page was loaded anew and has no tester (grid.mjs) */
    const me = `${Date.now()}.${++seq}`, user = game.users.getName(to);
    await limit(game.user.setFlag(NS, KEY, { seq: me, to, op, data: JSON.stringify(data) }), wait, `Foundry (asking ${to} for ${op})`);
    for (let t = 0; t < wait; t += 50) { const f = user.getFlag(NS, KEY); if (f?.seq === me) { const o = JSON.parse(f.out); if (!o.ok) throw new Error(`${to}: ${o.error}`); return o.value; } await sleep(50); }
    throw new Error(`${to} didn't answer ${op}`);
  };
  B.quit = () => { B.stopped = true; for (const [n, id] of B.hooks) Hooks.off(n, id); for (const f of B.off) f(); };
  return B;
}
