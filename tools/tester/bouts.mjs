/* Whole fights, judged step by step: every monster is run by the module, one press at a time, with free plans from thinker.mjs; the party plays from the player's
   page. One seed fixes the plans, the party's choices and the dice. It does and records; ledger.mjs judges. H: what host.mjs shares. */
import { PAID_MOST, alwaysSlowed, faceFor, mapOf, mix, seeded } from "./rules.mjs";
import { EDGE, degreesFor, feetBetween, plansFor, squaresBy } from "./thinker.mjs";
import { attacksRolled, attacksUnrolled, lateStart } from "./referee.mjs";
import { addLooked, judgeBout, judgePower, outOfWave, slim, cantBe } from "./ledger.mjs";
import { POWERS } from "./powers.mjs";
import { reportOf } from "./report.mjs";
import { toldOf } from "./told.mjs";
import { PLANTS, planter } from "./plants.mjs";

const PARTY = ["guard", "healer", "caster", "sneak", "champion"], SIZE = { 1: "med", 2: "lg", 3: "huge", 4: "grg" };
const field = [[14, 7], [17, 8], [18, 6], [16, 10], [15, 9]];
const beyond = [[16, 7], [19, 8], [20, 6], [18, 10], [17, 9]], hedge = [[5, 0, 5, 14, { move: 0, sound: 0 }]];
/* the bench's board: open ground west, a wall on x = 21 from y = 5 to 11 (host.mjs). at most four monsters: each has its own turn to judge */
export const BOUTS = [
  { id: "wolves", monsters: [["Dire Wolf", 6, 5], ["Dire Wolf", 6, 9]], party: field },
  { id: "goblins", monsters: [["Goblin Warrior", 6, 5], ["Goblin Commando", 6, 8], ["Goblin Pyro", 4, 7]], party: field },
  { id: "dead", monsters: [["Skeleton Guard", 5, 6], ["Zombie Shambler", 5, 9]], party: field },
  { id: "brutes", monsters: [["Ogre Warrior", 6, 5], ["Ogre Warrior", 6, 9]], party: field },
  { id: "cultist", monsters: [["Grioth Cultist", 4, 7], ["Skeleton Guard", 7, 8]], party: field },
  { id: "stench", monsters: [["Xulgath Warrior", 6, 5], ["Xulgath Warrior", 6, 9]], party: field },
  { id: "fire", monsters: [["Fire Scamp", 6, 5], ["Hobgoblin Soldier", 6, 9]], party: field },
  { id: "venom", monsters: [["Viper", 6, 5], ["Giant Centipede", 6, 7], ["Giant Scorpion", 5, 9]], party: field },
  { id: "croak", monsters: [["Boggard Warrior", 6, 5], ["Boggard Swampseer", 5, 8], ["Grioth Cultist", 4, 6]], party: field },
  { id: "breath", monsters: [["Hell Hound", 6, 5], ["River Drake", 6, 9]], party: field },
  { id: "grips", monsters: [["Python", 6, 7], ["Dire Wolf", 5, 9], ["Giant Scorpion", 5, 4]], party: field },
  /* wished for by the simulator: fatal weapons, constructs, bows beyond their first range increment, a higher level */
  { id: "picks", monsters: [["Hryngar Taskmaster", 6, 5], ["Dromaar Mountaineer", 6, 9]], party: field },
  { id: "made", monsters: [["Animated Armor", 6, 5], ["Animated Statue", 6, 9]], party: field },
  { id: "shots", monsters: [["Goblin Warrior", 2, 4], ["Goblin Warrior", 2, 8], ["Goblin Commando", 2, 12]], party: [[17, 7], [19, 8], [18, 6], [18, 10], [19, 12]] },
  { id: "scare", monsters: [["Scarecrow", 6, 7]], party: field },
  /* swarms: they have to go onto a hero to do anything (0.77.0, TF-23) */
  { id: "swarms", monsters: [["Rat Swarm", 6, 5], ["Goblin Warrior", 6, 9]], party: field },
  /* several of one creature at once, made for the mortal way (a party of the first level against its like). prefer: what the heroes' players reach for first, half the time */
  { id: "warband", monsters: [["Goblin Warrior", 8, 4], ["Goblin Warrior", 8, 6], ["Goblin Warrior", 8, 8], ["Goblin Warrior", 8, 10]], party: field, prefer: ["fear", "demoralize"] },
  /* the heroes cast and blast whenever they can: for what the table does by itself with spells, saves and healing (0.87.10) */
  { id: "spells", monsters: [["Goblin Warrior", 8, 4], ["Goblin Commando", 8, 6], ["Goblin Commando", 8, 8], ["Goblin War Chanter", 8, 10]], party: field, lean: 1, prefer: ["electric-arc", "frostbite", "ignition", "needle-darts", "telekinetic-projectile", "elemental-blast", "flying-flame", "earths-bile", "garden-of-healing", "heal", "lay-on-hands", "fear", "tangle-vine"] },
  { id: "runts", monsters: [["weak Goblin Warrior", 8, 4], ["weak Goblin Warrior", 8, 6], ["weak Goblin Warrior", 8, 8], ["weak Goblin Warrior", 8, 10]], party: field, prefer: ["fear", "demoralize", "ignition"] },
  { id: "bones", monsters: [["Skeleton Guard", 8, 4], ["Skeleton Guard", 8, 10], ["Zombie Shambler", 9, 6], ["Zombie Shambler", 9, 8]], party: field, prefer: ["heal-undead", "lay-on-hands-undead", "heal-wave"] },
  /* one kind each: goblins, skeletons and zombies are what the Runner's new minds are proven on first */
  { id: "raiders", monsters: [["Goblin Warrior", 8, 4], ["Goblin Warrior", 8, 10], ["Goblin Commando", 7, 7], ["Goblin War Chanter", 5, 7]], party: field, prefer: ["fear", "demoralize"] },
  /* the two kinds the Runner's own matrix plays on easy turns (0.87.0) */
  { id: "easy", monsters: [["Goblin Warrior", 8, 4], ["Goblin Commando", 8, 6], ["Goblin Warrior", 8, 8], ["Goblin Commando", 8, 10]], party: field, prefer: ["demoralize"] },
  /* two stand near the party, two farther off behind a hedge: sight stops at it, sound and steps don't, so those two hear the fight before they see it (0.87.0) */
  { id: "camp", monsters: [["Goblin Warrior", 9, 5], ["Goblin Commando", 9, 9], ["Goblin Warrior", 1, 5], ["Goblin Commando", 2, 10]], party: beyond, walls: hedge, prefer: ["demoralize"] },
  { id: "ambush", monsters: [["Wolf", 9, 5], ["Bandit", 9, 9], ["Wolf", 1, 5], ["Bandit", 2, 10]], party: beyond, walls: hedge, prefer: ["fear", "frostbite"] },
  { id: "skeletons", monsters: [["Skeleton Guard", 8, 4], ["Skeleton Guard", 8, 10], ["Skeletal Champion", 8, 7]], party: field, prefer: ["heal-undead", "lay-on-hands-undead", "heal-wave"] },
  { id: "zombies", monsters: [["Zombie Shambler", 9, 4], ["Zombie Shambler", 9, 10], ["Zombie Brute", 8, 7]], party: field, prefer: ["heal-undead", "lay-on-hands-undead", "heal-wave"] },
  { id: "guards", monsters: [["Skeleton Guard", 8, 4], ["Skeleton Guard", 8, 6], ["Skeleton Guard", 8, 8], ["Skeleton Guard", 8, 10]], party: field, prefer: ["heal-undead", "lay-on-hands-undead", "heal-wave"] },
  { id: "shamblers", monsters: [["Zombie Shambler", 9, 4], ["Zombie Shambler", 9, 6], ["Zombie Shambler", 9, 8], ["Zombie Shambler", 9, 10]], party: field, prefer: ["heal-undead", "lay-on-hands-undead", "heal-wave"] },
  { id: "pack", monsters: [["Wolf", 8, 4], ["Wolf", 8, 7], ["Wolf", 8, 10]], party: field, prefer: ["tangle-vine", "earths-bile", "ignition"] },
  { id: "tunnels", monsters: [["Kobold Tunnelrunner", 8, 4], ["Kobold Tunnelrunner", 8, 7], ["Kobold Tunnelrunner", 8, 10]], party: field, prefer: ["needle-darts", "frostbite"] },
  { id: "robbers", monsters: [["Bandit", 8, 4], ["Bandit", 8, 7], ["Bandit", 8, 10]], party: field, prefer: ["fear", "demoralize", "frostbite"] },
  /* one whose Grab costs an action (0.81.0: what to do when the Strike before it misses) */
  /* the party with its back to the board's wall (x = 21, y = 5 to 11): a push has nowhere to go (0.83.0) */
  { id: "walled", monsters: [["Goblin Warrior", 16, 5], ["Goblin Warrior", 16, 9], ["Goblin Commando", 16, 7], ["Goblin Warrior", 17, 11]], party: [[20, 6], [20, 8], [20, 10], [19, 7], [19, 9]], prefer: ["fear", "demoralize"] },
  { id: "tongues", monsters: [["Boggard Warrior", 8, 5], ["Boggard Warrior", 8, 9], ["Python", 8, 7]], party: field },
  { id: "jaws", monsters: [["Crocodile", 7, 5], ["Crocodile", 7, 9]], party: field }
];

/** What the paid thinker was told and did, a turn at a time, small enough to be read by somebody who grades it. */
export const thinksOf = rec => ({ id: rec.id, paid: rec.paid, seed: rec.seed, versions: rec.versions, end: rec.end, rounds: rec.meter.length, cost: costOfUses(rec.uses), uses: rec.uses, monsters: rec.def.monsters.map(m => m[0]), board: rec.turns[0]?.start?.tokens ?? null,
  turns: rec.turns.map(t => ({ n: t.n, round: t.round, who: t.who, name: t.name, side: t.side, hp: Object.fromEntries(Object.entries(t.end?.tokens ?? {}).map(([id, x]) => [id, x.hp])), ...(t.side === "monster" ? { idle: t.idle ?? null, away: !!t.away, stall: t.stall ?? null, thinks: t.thinks ?? [], plans: t.subs.map(s => ({ packet: s.packet, labels: s.labels, steps: s.steps.map(S => ({ step: S.step, state: S.state, note: S.said ?? null, claim: S.claim, ms: S.ms })) })) } : {}) })) });
/** The lines Auto waits for: every open one of the step just played, while the module itself says it waits for the GM (`gmWait`, or a last step's `gmEnded` with `autoHeld`). */
export const waitsForGM = (q, owed) => !q || !((q.state === "ready" && q.gmWait) || (q.state === "done" && q.gmEnded && q.autoHeld)) ? [] : Object.entries(owed ?? {}).filter(([, o]) => o?.r === q.id && o.i === (q.pos ?? 0) - 1 && !o.e && !(o.t?.length && o.t.every(x => o.c?.[x] != null)));
/** How a fight was played, as its name says it: on Auto, or with a paid thinker (the table's own model rule, or one model for every monster). */
export const wayOf = o => `${o.real ? "/real" : ""}${o.auto ? "/auto" : ""}${o.natural ? "/natural" : ""}${o.mortal ? `/mortal${o.worn < 1 ? "/worn" : ""}` : ""}${o.paid ? `/${o.paid === "rule" ? "api" : o.paid}` : ""}`;
/** What a list of answers from the API cost, and how many there were in the last hour. */
export const costOfUses = l => (l ?? []).reduce((n, u) => n + (Number.isFinite(u?.cost) ? u.cost : .15), 0)   /* an answer with no price counts dear, so a limit still holds */, lastHour = (l, now) => (l ?? []).filter(u => now - (u?.at ?? 0) < 3600000).length;
export function attachBouts(B, H) {
  const { PLAYER, BRIDGE, W } = H, O = B.bouts = { on: false, stop: false, done: [], findings: [], error: null, marks: {} };
  const plain = v => JSON.parse(JSON.stringify(v ?? null)); let fightNo = 0; const DEAD = 240000, within = (p, ms, what) => (H.limit ?? (x => x))(p, ms, what);
  const body = (s, id) => { const t = s.tokens[id]; return t && { id, square: t.sq, size: SIZE[t.w] ?? "med", hp: t.hp, max: t.max, side: t.side, dead: t.dead, conds: t.conds.map(c => c.slug) }; }, up = b => b && !b.dead && b.hp > 0 && !b.conds.includes("unconscious");

  /** One fight. def: { id, monsters, party }. long: nobody is let die, so it lasts its rounds. natural (on Auto only): the heroes' dice too fall as they fall, from the
      seed, where they are otherwise turned to a degree asked for. mortal: the heroes begin with their own hit points and nobody mends them between turns: they fall, roll
      their recovery checks, are healed back up by a friend, or die. worn: the share of their hit points they begin it with. */
  async function play(def, { seed, rounds = 4, mortal = false, worn = 1, long = rounds > 6 && !mortal, dirt = false, until = Infinity, plants = null, auto = false, natural = false, paid = null, most = Infinity, perHour = 110 }) {
    /* a fight given up as hung (one, below) may still wake: it does nothing more once another number is up */
    const mine = ++fightNo, stopped = () => { if (O.stop || B.stopped || mine !== fightNo) throw new Error("stopped"); H.guard(); O.beat = Date.now(); };
    stopped();
    const plant = plants ? planter(plants, H) : null;
    const rec = { id: `bout/${def.id}/${seed}${wayOf({ auto, natural, mortal, worn, paid, real: H.real?.() })}`, auto, ...(natural ? { natural } : {}), ...(mortal ? { mortal, worn } : {}), ...(paid ? { paid, uses: [] } : {}), creature: def.id, def, seed, rounds, long, dirt, versions: H.versions(), roles: {}, msgs: {}, turns: [], edges: [], meter: [], started: Date.now() }; O.rec = rec;
    /* def.map: a map that is there already, with its own monsters on it (host.mjs, seat) */
    const on = def.map ? await H.seat(def) : null; Object.assign(EDGE, on ? { x: on.size[0], y: on.size[1] } : { x: 29, y: 19 }); if (on) rec.def = def = { ...def, monsters: on.M.map(t => [t.name]) };
    const [[name, i, j], ...rest] = def.monsters, { m, T, also } = on ? { m: on.M[0], T: on.T, also: on.M.slice(1) } : await H.setScene({ creature: name, at: { me: [i, j], ...Object.fromEntries(PARTY.map((r, n) => [r, def.party[n]])) }, also: rest.map(([n, x, y]) => [n, [x, y], { run: true, auto }]), pre: { auto }, walls: def.walls });
    const M = [m, ...also].map(t => t.id), P = T.map(t => t.id), kind = Object.fromEntries(M.map((id, n) => [id, def.monsters[n][0]])), items = {}, used = {}, gone = new Set(), kept = {}, demoralized = new Set(); const seats = PARTY.slice(0, P.length); seats.forEach((r, n) => { rec.roles[r] = P[n]; }); if (H.real?.()) rec.real = true; rec.roles.me = M[0];
    for (const [k, id] of M.entries()) if (def.monsters.slice(0, k).some(x => x[0] === def.monsters[k][0])) await H.token(id).update({ name: `${def.monsters[k][0]} ${k + 1}` });
    const order = []; for (let n = 0; n < Math.max(M.length, P.length); n++) { if (M[n]) order.push(M[n]); if (P[n]) order.push(P[n]); }
    /* on a map of its own the order is rolled, by the seed: a d20 and Perception, a tie to the foe (Player Core, Initiative) */
    if (on) { const r = seeded(mix(seed, 0, "initiative")), of = Object.fromEntries([...M, ...P].map(id => [id, Math.floor(r() * 20) + 1 + (H.token(id).actor?.perception?.mod ?? 0)])); order.sort((a, b) => of[b] - of[a] || M.includes(b) - M.includes(a)); rec.initiative = of; }
    rec.order = order.length; rec.heroes = Object.fromEntries(seats.map((r, n) => [r, H.heroOf?.(H.token(P[n]).actor) ?? null]));
    stopped(); await H.quiet(300, 3000); await H.clearErrors(); stopped(); H.tapeOn(); if (long) await keepUp(P, M, true); if (mortal) for (const id of P) { const a = H.token(id).actor; for (const c of ["wounded", "doomed", "prone"]) if (a.hasCondition(c)) await a.decreaseCondition(c, { forceRemove: true });   /* healed up after the last fight, a fallen hero is wounded a moment later */ await a.update({ "system.attributes.hp.temp": 0, "system.attributes.hp.value": Math.ceil(a.system.attributes.hp.max * worn) }); } if (dirt) await soil(true);
    stopped(); try { if (paid) await H.pickModel(M, paid === "rule" ? null : paid); if (paid) await pace(); await H.begin(order, paid ? "api" : "chat"); } catch (e) { rec.end = "error"; rec.stall = e.message; } let unanswered = false, old = Object.fromEntries(M.map(id => [id, null])), edge = null, k = 0, row = { stepMs: [], turnMs: [], askMs: [] }, round = 1, stuck = 0, wedged = 0;
    try {
      for (; !rec.end; k++) {
        stopped(); if ((paid || mortal) && H.round() > round) { rec.meter.push({ round, ...H.meter(), ...row }); row = { stepMs: [], turnMs: [], askMs: [] }; round = H.round(); if (round > rounds) { rec.end = `${rounds} rounds`; break; } }   /* the dead are passed over and the fallen move in the order, so the round is read, not counted */
        const who = H.now(), side = M.includes(who) ? "monster" : "party", turn = { n: k, round: H.round(), who, side, name: H.token(who)?.name ?? "?", subs: [], tried: [], powers: [], at: Date.now() }, from = H.mark(); if (!who) { rec.end = "nobody's turn"; break; }
        O.at = `${rec.id}, round ${turn.round}, ${turn.name}`; O.beat = Date.now();
        const rnd = seeded(mix(seed, k)); for (const p of [BRIDGE, PLAYER]) await B.ask(p, "seed", { s: mix(seed, k) }); B.rand = seeded(mix(seed, k, "gm"));
        await B.ask(PLAYER, "play", { react: rnd() < .6 ? "react" : "pass", saves: auto, foe: side === "monster" ? who : M[0], hits: true }); B.back = side === "monster";
        rec.turns.push(turn); let asked = null; unanswered = false;
        try {
          if (side === "monster" && up(body(H.snap(), who))) asked = await H.asked(who, old[who], tend);
          turn.askMs = Date.now() - turn.at; if (asked) row.askMs.push(turn.askMs);
          /* the Runner's own matrix plays at once: it is followed from the moment it is seen, and this change of turn isn't judged (its results run into the turn's first step) */
          if (auto && asked?.by?.by === "matrix") { turn.mark = H.mark(); turn.fol = H.follow?.(who, asked.id) ?? null; edge = null; } else await settle(900);
          if (edge) { edge.after = H.snap(); edge.events = H.since(edge.mark); delete edge.mark; H.keepCards(rec, edge.events); edge.cards = edge.events.filter(e => e.k === "msg").length; edge.to = who; rec.edges.push(edge); edge = null; }
          turn.start = H.snap();
          if (side === "monster") await (paid ? thought(turn, asked, who) : monster(turn, asked, rnd)); else await member(turn, rnd);
          const hung = turn.subs.flatMap(s => s.steps).find(S => S.stall); if (hung) throw Object.assign(new Error(hung.stall), { stall: true });
          wedged = 0; if (side === "monster") stuck = 0;
        } catch (e) { if (e.message === "stopped" || e.guard || e.api) throw e; turn.stall = e.message; turn.note = plain(H.reqsOf(who).at(-1)); turn.windows = { gm: B.answerNow("windows"), bridge: await B.ask(BRIDGE, "windows").catch(() => null) }; rec.stalls = (rec.stalls ?? 0) + 1; /* the party's own turns say nothing about the Runner: its turns are counted by themselves */ if (side === "monster") stuck++; if (++wedged >= 3 || stuck >= 3) { rec.end = "wedged"; break; } if (side === "monster") { const r = H.latest(who); if (r) await H.giveUp(r.id).catch(() => {}); } }
        edge = null;   /* it hung before its start was seen: this change of turn isn't judged */
        await settle(turn.auto ? 1800 : 900); turn.end = H.snap(); turn.ms = Date.now() - turn.at; row.turnMs.push(turn.ms); const events = H.since(from); H.keepCards(rec, events); turn.cards = side === "monster" ? events.filter(e => e.k === "msg" && rec.msgs[e.id]?.author === BRIDGE).length : 0; await plant?.owed(turn.n, turn); turn.owed = plain(H.owed()); if (paid) spentHere(); turn.requests = H.reqsOf(who).map(r => r.id);
        if (side === "monster") old[who] = H.latest(who)?.id ?? null; turn.loose = [...new Set(turn.loose ?? [])];
        /* on Auto the turn passed by itself: what that change did is read here, before the party is made fit again */
        if (turn.auto && turn.autoMark != null && H.now() !== who) { const ev = H.since(turn.autoMark); rec.edges.push({ turn: k, from: who, to: H.now(), round: turn.round, before: turn.autoLast, after: turn.end, events: ev, cards: ev.filter(e => e.k === "msg").length, loose: turn.loose, auto: true, ...(unanswered ? { rig: true } : {}), stuck: H.reqsOf(who).filter(r => !r.reaction && ["requested", "submitted", "running", "saves"].includes(r.state)).map(r => r.state) }); }
        /* one that ran off the map is let go, as the GM would: it is out of the fight, though its token stays, hidden */
        if (paid && side === "monster") { const q = H.latest(who); if (q?.state === "fled") { await H.letGo(q.id).then(() => { gone.add(who); turn.away = true; }, e => { (turn.odd ??= []).push(`letting it go: ${e.message}`); }); await settle(900); } }
        const s = H.snap(), standing = l => l.some(id => !gone.has(id) && up(body(s, id)));
        if (side === "party" && !standing(M)) { rec.end = "the monsters are down"; break; } if (def.few && M.filter(id => !gone.has(id) && up(body(s, id))).length <= def.few) { rec.end = `${def.few} or fewer monsters left`; break; } if (!standing(P)) { rec.end = "the party is down"; break; }
        if (Date.now() > until) { rec.end = "out of time"; break; }
        if (paid && costOfUses(rec.uses) >= most) { rec.end = "the money is spent"; break; }
        /* the round is over when the last in order has played: the party is made fit again outside everything that is judged */
        if (!paid && !mortal && H.nextUp() === order.find(id => H.token(id))) { rec.meter.push({ round, ...H.meter(), ...row }); row = { stepMs: [], turnMs: [], askMs: [] }; round++; if (round > rounds) { rec.end = `${rounds} rounds`; break; } if (dirt) await soil(true); }
        if (long || !paid && !mortal && (side === "party" || turn.auto)) await keepUp(P, M, long);   /* outside everything that is judged */
        if (paid) await pace();
        if (H.now() !== who) continue;   /* on Auto the turn has moved on by itself */
        const loose = [...new Set(turn.loose ?? [])]; const next = H.nextUp(), set = await plant?.ready(turn.n, who, side, next) ?? null, raised = !!H.snap().tokens[next]?.shield?.raised; if (set) await H.quiet(900);
        edge = { turn: k, from: who, round: H.round(), before: H.snap(), mark: H.mark(), loose };
        const sly = plant?.edge(turn.n, set, next, P, raised); await H.next(who); if (sly) { let over = false; const end = sly.finally(() => { over = true; }); while (!over) { await tend(); await H.sleep(250); } await end; } stopped();   /* a venom's save is pressed meanwhile */ if (H.now() === who) { await H.next(who); }
        if (H.now() === who && H.round() === turn.round) { rec.end = "wedged"; turn.stall ??= "the turn wouldn't move on"; break; }
        edge.stuck = H.reqsOf(who).filter(r => !r.reaction && ["requested", "submitted", "running", "saves"].includes(r.state)).map(r => r.state);
      }
    } catch (e) { if (mine !== fightNo) return rec; if (e.guard) rec.guard = true; if (e.api) { rec.end = "the API stopped"; rec.stall = e.message; } else if (e.message !== "stopped") { rec.end = "error"; rec.stall = `${e.message} ${(e.stack ?? "").split("\n")[1] ?? ""}`; } else rec.end = "stopped"; }
    if (mine === fightNo && !rec.meter.length) rec.meter.push({ round, ...H.meter(), ...row });
    if (mine !== fightNo) return rec;
    if (paid) spentHere();
    if (plant) rec.plant = plant; return rec;

    /* saves asked on cards of their own (a venom's, an aura's): pressed on the player's page, with the seed's die */
    /* one at a time: whoever asks while a card is being pressed waits for that press, so a save that is only slow isn't called missing */
    var mind;
    function tend() { return tending ??= press().finally(() => { tending = null; }); }
    async function press() { H.choose?.(() => { mind ??= seeded(mix(seed, 0, "repent")); const r = mind(); return auto && !paid && r >= .85 ? null : r < .45 ? "repent" : "refuse"; }); let n = 0; for (const c of H.saveCards()) if (!pressed.has(c.card)) { pressed.add(c.card); n++; if (await B.ask(PLAYER, "pressCard", { card: c.card, label: "Save", q: {} }).catch(() => false)) continue;
      const m = (missed.get(c.card) ?? 0) + 1; missed.set(c.card, m); if (m < 3) { pressed.delete(c.card); continue; } (rec.rig ??= []).push("the stand-in found no Save button on a save's card on the player's page"); if (edge) edge.rig = true; else unanswered = true; } return n; }
    async function settle(ms) { stopped(); await H.quiet(ms); stopped(); for (let n = 0; n < 6 && await tend(); n++) await H.quiet(1200); }

    function madeBefore(turn) { return turn.subs.reduce((n, s) => n + (s.missed ?? 0), 0) + turn.subs.flatMap(s => s.steps.map(S => attacksRolled(S, s) + attacksUnrolled(S, s))).reduce((a, b) => a + b, 0); }
    /** One accepted plan, pressed to its end and timed. */
    async function press1(turn, sub, who, sly) { turn.subs.push(sub); await H.runSteps(sub, who, P[0]); await sly; delete sub.case.tend; delete sub.case.playerSave; for (const S of sub.steps) { S.ms = S.after.t - S.before.t; noted(turn, sub, S, who); } }
    /** Its time, and who is left to the GM by it. */
    function noted(turn, sub, S, who) { row.stepMs.push(S.ms); if (["manual", "stopped"].includes(S.state) || S.claim?.gm || S.claim?.left) turn.loose = [...(turn.loose ?? []), who, sub.labels?.[S.step.target] ?? null, ...(S.saves ?? [])].filter(Boolean); }

    /** A monster's turn: planned from what its packet offers until it has nothing left or nothing is asked. */
    async function monster(turn, r, rnd) {
      const who = turn.who; if (!r) { turn.idle = "down"; return; }
      for (let again = 0; again < 4 && r; again++) {
        if (!r.packet) { turn.idle = r.note ?? r.state; return; } if (!turn.packet) turn.packet = plain(r.packet);
        const sub0 = { id: rec.id, creature: kind[who], roles: { ...rec.roles }, msgs: rec.msgs, items: items[kind[who]] ??= H.itemsOf(kind[who]) }; turn.slow ??= alwaysSlowed(sub0.items);
        if (r.by?.by === "matrix") { const next = await byMatrix(turn, r, who, sub0); if (next === undefined) return; r = next; continue; }
        if (r.notEasy) (turn.notEasy ??= []).push(r.notEasy);
        let took = null, fol = null; for (const p of plansFor(r.packet, rnd, used[kind[who]] ??= { ...def.tries })) { stopped(); const c = await H.checkPlan(r, p.steps).catch(e => { if (e.stall) throw e; return { ok: false, reason: `the check itself failed: ${e.message}` }; }), t = { tag: p.tag, steps: p.steps, ok: !!c?.ok, reason: c?.reason ?? null, answer: true }; turn.tried.push(t);
          if (p.tag === "mustRefuse") { used[kind[who]].mustRefuse = 1; continue; } if (!t.ok) { for (const key of p.keys) used[kind[who]][key] = (used[kind[who]][key] ?? 0) + .5; continue; }
          const sub = H.subRecord(sub0, r, who, { id: `turn ${turn.n}`, board: "bout", steps: p.steps, want: plant ? plant.wish(p.steps, degreesFor(p.steps, rnd)) : degreesFor(p.steps, rnd), pre: {}, tend: () => { if (mine === fightNo) O.beat = Date.now(); return tend(); }, calm: 900, playerSave: true, attacksBefore: madeBefore(turn) }); fol = auto ? H.follow?.(who, r.id) ?? null : null; if (auto) turn.mark ??= H.mark();   /* Auto begins at once: its first Strike can be over before the answer is read (2026-12-27) */ try { sub.answer = await H.submit(r, p.steps); } catch (e) { fol?.stop(); throw e; }
          { const now = H.latest(who)?.steps; if (now?.some(s => s.power && !s.power.first)) { const list = plain(now); Object.assign(sub.case, { steps: list, want: plant ? plant.wish(list, degreesFor(list, rnd)) : degreesFor(list, rnd) }); } }   /* a power written out as its parts (0.75.0): each has its own degree */
          if (sub.answer?.state !== "ready" && !(auto && ["running", "saves", "done"].includes(sub.answer?.state))) { fol?.stop(); fol = null; t.ok = false; t.reason = sub.answer?.reason ?? sub.answer?.state; if (H.latest(who)?.state !== "requested") break; continue; }
          for (const key of p.keys) used[kind[who]][key] = (used[kind[who]][key] ?? 0) + 1; took = sub; break; }
        if (!took) { turn.idle = "no plan was taken"; await H.giveUp(r.id).catch(() => {}); return; }
        if (auto) { (turn.autoPlans ??= []).push(took.case?.steps ?? []); turn.autoItems ??= Object.fromEntries(Object.entries(sub0.items ?? {}).filter(([, i]) => i.bonus != null).map(([id, i]) => [id, { name: i.name, bonus: i.bonus, traits: i.traits }])); took.case.free = true; took.case.want = (took.case.steps ?? []).map(() => null); took.answer = { state: "ready" };   /* its dice fall as they fall */
          const saves = {}, sly = plant?.step(turn.n, took, P, r.id); try { r = await watch(turn, r, who, saves, fol); } finally { await sly; await told(turn, took, who, fol, saves); } if (!r) return; continue; } const sly = plant?.step(turn.n, took, P, r.id); await press1(turn, took, who, sly);
        const q = H.latest(who); if (H.now() !== who || !q || q.id === r.id || !["requested"].includes(q.state)) return; r = await H.asked(who, r.id, tend);
      }
      if (r) { turn.idle = "asked again more than four times"; await H.giveUp(r.id).catch(() => {}); }
    }

    /** An easy turn the Runner's own matrix planned (0.87.0): nothing is handed in; it is watched and judged like any turn on Auto. Answers the next request,
        the same turn when its plan was refused and goes out to be thought about, or undefined when the turn is over. */
    async function byMatrix(turn, r, who, sub0) {
      const fol = turn.fol ?? null; delete turn.fol; const M0 = turn.matrix = { id: r.id, plan: plain(r.plan), kind: kind[who], packet: plain(r.packet) };
      let q = r; for (const end = Date.now() + 20000; q?.id === r.id && q.state === "submitted" && Date.now() < end;) { stopped(); await H.sleep(50); q = H.latest(who); }
      if (!q || q.id === r.id && q.state === "requested") { fol?.stop(); M0.refused = q?.notEasy ?? "?"; turn.mark = undefined; await settle(300); return q ?? undefined; }
      M0.steps = plain(q.steps); if (!auto) { turn.idle = "a matrix turn is only followed on Auto"; return; }
      const sub = H.subRecord(sub0, q, who, { id: `turn ${turn.n}`, board: "bout", free: true, steps: plain(q.steps ?? r.plan?.steps ?? []), want: (q.steps ?? []).map(() => null), pre: {}, tend: () => tend(), calm: 900, playerSave: true, attacksBefore: madeBefore(turn) }); sub.answer = { state: "ready" };
      (turn.autoPlans ??= []).push(sub.case.steps); turn.autoItems ??= Object.fromEntries(Object.entries(sub0.items ?? {}).filter(([, i]) => i.bonus != null).map(([id, i]) => [id, { name: i.name, bonus: i.bonus, traits: i.traits }]));
      const saves = {}; let next = null; try { next = await watch(turn, r, who, saves, fol); } finally { await told(turn, sub, who, fol, saves); const L = lateStart(sub.steps, M0.steps); if (L.missed || L.steps.length < sub.steps.length) { M0.late = sub.steps.length - L.steps.length + (sub.steps[0]?.i ?? 0); sub.steps = L.steps; sub.missed = L.missed; sub.case.attacksBefore += L.missed; } }
      M0.end = H.latest(who)?.id === r.id ? H.latest(who).state : "asked again"; return next ?? undefined;
    }

    /** A turn thought for by the API: its plan is waited for, then pressed step by step and judged like any other. What it was told, what it answered and
        what was refused are kept, for whoever judges how well it played. */
    async function thought(turn, r, who) {
      turn.thinks = [];
      for (let again = 0; again < 8 && r; again++) {
        if (!r.packet) { turn.idle = r.note ?? r.state; return; } if (!turn.packet) turn.packet = plain(r.packet);
        const T = { request: r.id, packet: plain(r.packet), at: Date.now(), refused: [] }; turn.thinks.push(T); const q = await answered(turn, T, r, who); while (O.hold && spentHere().length) { stopped(); O.at = "waiting: the first paid answer is being read"; await H.sleep(500); } if (!q) return;
        if (q.id !== r.id) { r = q.state === "requested" ? await H.asked(who, r.id, tend) : q; T.end = "asked again"; continue; }
        if (!["ready", "held"].includes(q.state)) { turn.idle = `${q.state}: ${q.note ?? ""}`; return; } if (!q.steps?.length) { turn.idle = "it chose to do nothing"; return; }
        const steps = plain(q.steps), sub0 = { id: rec.id, creature: kind[who], roles: { ...rec.roles }, msgs: rec.msgs, items: items[kind[who]] ??= H.itemsOf(kind[who]) }; turn.slow ??= alwaysSlowed(sub0.items);
        const sub = H.subRecord(sub0, q, who, { id: `turn ${turn.n}`, board: "bout", free: true, steps, want: steps.map(() => null), pre: {}, tend: () => { if (mine === fightNo) O.beat = Date.now(); return tend(); }, calm: 900, playerSave: true, attacksBefore: madeBefore(turn) }); sub.answer = { state: "ready" };
        await press1(turn, sub, who); const now = H.latest(who); if (H.now() !== who || !now || now.id === r.id || ["done", "manual", "stopped", "fled", "gone"].includes(now.state)) return; r = now.state === "requested" ? await H.asked(who, r.id, tend) : now;   /* the API may have answered already */
      }
      if (r) { turn.idle = "asked again more than eight times"; await H.giveUp(r.id).catch(() => {}); }
    }
    /** Waits for the API's plan. Answers the request as it then stands, or null when there is nothing to press. An API that is slow, busy or stopped is never the
        module's fault: the first call that fails or never answers ends the paid run, by name. */
    async function answered(turn, T, r, who) {
      let q = r, tries = r.tries ?? 0, end = Date.now() + (turn.n < 2 ? 300000 : 180000), capped = null, woken = null;
      const keep = () => Object.assign(T, { ms: Date.now() - T.at, state: q?.state ?? "gone", by: plain(q?.by), plan: plain(q?.plan), verdict: q?.verdict ?? null, triesUsed: tries }), stop = why => { keep(); return Object.assign(new Error(`the API stopped: ${why}`), { api: true }); };
      const none = async why => { keep(); T.gaveUp = why; turn.idle = "no plan was taken"; await H.giveUp(r.id).catch(() => {}); return null; };
      for (;;) { stopped(); await tend(); q = H.latest(who); if (H.now() !== who || !q) { keep(); T.end = "the turn moved on"; return null; } if (q.id !== r.id) { keep(); return q; }
        if (q.nudged && !T.nudge && q.refused?.[0]) T.nudge = { why: q.refused[0].reason ?? null, plan: plain(q.refused[0].plan) };   /* the Runner's question that uses up no try */
        if ((q.tries ?? 0) > tries) { tries = q.tries; end = Date.now() + 180000; T.refused.push({ why: q.verdict ?? null, plan: plain(q.plan) }); }
        const waiting = ["requested", "submitted"].includes(q.state); if (!waiting) { keep(); return q; }
        if (q.gaveUp || q.state === "requested" && tries >= 2) return none(q.verdict ?? "its plans were refused"); if (Date.now() > until) return none("out of time");
        const note = H.apiNote(); if (note?.state === "stopped" || note?.state === "no-key") throw stop(note.reason || note.state);
        /* the bridge stops at so many calls an hour, on purpose. It is woken only when that hour is over by the clock: the calls it counts aren't all on the fight's record */
        if (note?.state === "capped") { capped ??= Date.now(); O.at = `${rec.id}: the bridge's calls for this hour are used up`; end = Date.now() + 180000; if (woken) { if (Date.now() - woken > 90000) throw stop(note.reason); } else if (Date.now() - capped > 3660000) { woken = Date.now(); await H.wake(r.id); } await H.sleep(10000); continue; }
        capped = woken = null;
        /* a call that failed is never sent again unseen: it may have cost money (Rhea, 2026-12-24: "You really need to not waist $ like that") */
        if (q.handedOff && q.state === "requested") { (T.handed ??= []).push(q.handedOff.reason ?? null); rec.noAnswer = (rec.noAnswer ?? 0) + 1; throw stop(`a call failed: ${q.handedOff.reason ?? "handed on"}`); }
        if (Date.now() > end) { rec.noAnswer = (rec.noAnswer ?? 0) + 1; throw stop("no answer in three minutes"); } await H.sleep(200); }
    }
    /* the fight waits for the hour to have room again, so the bridge's own stop isn't reached */
    async function pace(room = 16) { const all = () => [...(O.uses ?? []), ...spentHere()]; for (const at = O.at; lastHour(all(), Date.now()) > perHour - room && Date.now() < until;) { stopped(); O.at = `${at ?? rec.id}, waiting: ${perHour} calls in the last hour`; await H.sleep(10000); } }
    /** What the API was paid in this fight so far: the longest list seen, since a fight that is gone has none. */
    function spentHere() { const l = H.fighting?.() ? plain(H.uses()) : []; if (l.length > rec.uses.length) rec.uses = l; return rec.uses; }

    /** On Auto nobody presses: the turn is watched until the module says it is over, and judged as one. */
    async function watch(turn, r, who, seen, fol) { turn.auto = true; turn.doneFor ??= []; turn.mark ??= H.mark(); const luck = seeded(mix(seed, k, "saves")); const answer = () => H.answerSaves?.(who, seen, () => natural ? null : ["criticalSuccess", "success", "success", "failure", "failure", "criticalFailure"][Math.floor(luck() * 6)]); let still = 0; const from = turn.mark, due = () => { const l = H.saveCards(); if (!l.length) return false; const ids = new Set(H.since(from).map(e => e.id)); return l.some(c => ids.has(c.card)); }; let last = false; for (const end = Date.now() + 150000; ;) { stopped(); await tend(); answer(); const q = H.latest(who), wait = waitsForGM(q, H.owed()); if (H.now() !== who || !q || (!wait.length && ["done", "manual", "stopped", "fled"].includes(q.state)) || (q.id !== r.id && q.state === "requested")) break; if (Date.now() > end) throw new Error("150 s and the Auto turn isn't over");
        /* Auto waits for what a step left to the GM: she deals with it and presses Done on its line, two seconds later */
        still = wait.length ? still + 1 : 0; if (still > 6) { still = 0; last = q.state === "done"; for (const [k, o] of wait) { turn.doneFor.push(`${o.it}: ${o.s}`); await H.pressDone(k); } }
        await H.sleep(300); }
      const asks = () => { const q = H.latest(who); return H.now() === who && q && q.id !== r.id && q.state === "requested"; };
      /* the module ends a finished turn 2 seconds later, its own second look within some 17; a question still open on it, or a pause, rightly holds it */
      for (let n = 0, all = 0; n < 100 && all < 750 && H.now() === who && !asks(); all++) { stopped(); /* a save its last step asked for holds the turn too, and somebody has to roll it */ await tend(); answer(); if (all === 749) turn.autoHeld = true; const q = H.latest(who); if (last && n >= 40 || !last && !(q?.id === r.id && q.state === "done" && q.autoEnd) && n >= 40) break; n = q?.react || H.paused?.() || due() ? 0 : n + 1; await H.sleep(200); } const q9 = H.latest(who), here = H.now() === who && !asks(); turn.autoStays = !here || turn.autoHeld ? false : last ? "line" : q9?.id === r.id && q9.state === "done" && q9.autoEnd && !q9.gmEnded && !q9.delayed ? "plain" : false; const ev = H.since(from); H.keepCards(rec, ev); turn.autoEvents = ev.filter(e => ["msg", "hp"].includes(e.k)); const cards = ev.filter(e => e.k === "msg").map(e => rec.msgs[e.id]); turn.hits = ev.filter(e => e.k === "hp").map(e => ({ ...e, shown: cards.some(m => m && (m.damageTaken || m.type === "damage-roll") && (m.token === e.token || m.target === e.token || m.applied || m.damageTaken)) }));
      /* the module dropped the rest of its plan and asks for a new one: planned again, as when the GM presses */
      for (let n = 0; n < 40 && asks() && fol?.busy(); n++) await H.sleep(100);   /* its last step is still being read */
      return asks() ? await H.asked(who, r.id, tend) : null; }
    /** What the follower told apart becomes the turn's steps, judged as if they had been pressed. From the first that couldn't be told apart on, none is: what came before it isn't known. */
    async function told(turn, sub, who, fol, saves) {
      delete sub.case.tend; delete sub.case.playerSave; if (!fol) return; const asked = await B.ask(PLAYER, "asked").catch(() => []); fol.stop().give(asked ?? [], saves.all); sub.end = H.latest(who)?.state ?? "gone"; turn.subs.push(sub);
      if (fol.error) (rec.rig ??= []).push(`following a turn on Auto: ${fol.error}`); if (fol.dropped.length) sub.dropped = fol.dropped; const lost = [...(turn.unclear ? fol.steps : []), ...fol.unclear]; if (!turn.unclear) sub.steps = fol.steps; if (lost.length) turn.unclear = [...(turn.unclear ?? []), ...lost.map(S => ({ i: S.i, do: S.step?.do ?? null, ...(S.jumped ? { jumped: S.jumped } : {}), ...(S.never ? { never: true } : {}), ...(S.unsure ? { unsure: S.unsure } : {}) }))];
      for (const S of sub.steps) { H.keepCards(rec, S.events); noted(turn, sub, S, who); } turn.autoLast = fol.end; turn.autoMark = fol.mark; if (fol.mark != null) turn.autoEvents = H.since(turn.mark).slice(0, Math.max(0, fol.mark - turn.mark)).filter(e => ["msg", "hp"].includes(e.k)); }   /* the next creature's turn isn't its doing */

    /** A party member's turn: stand, one of its powers, then walk up and Strike with what is left. */
    async function member(turn, rnd) {
      const who = turn.who, role = PARTY[P.indexOf(who)]; await H.mend?.(H.token(who).actor);   /* a broken shield can't be raised, and in a long fight it breaks */ let s = H.snap(), me = body(s, who); if (!up(me)) { turn.idle = "down"; if (mortal) await recovery(turn, who); return; }
      const v = x => s.tokens[who].conds.find(c => c.slug === x)?.value ?? 0; let acts = Math.max(0, 3 - Math.max(v("slowed"), v("stunned"))), n = 0; const A = H.token(who).actor;
      const did = (what, more) => (turn.acts ??= []).push({ do: what, ...more }), held = b => b.conds.some(c => ["grabbed", "restrained", "immobilized"].includes(c));
      if (me.conds.includes("prone") && acts && !held(me)) { await A.decreaseCondition("prone", { forceRemove: true }); acts--; did("stand"); }   /* Stand has the move trait: not while held */
      if (me.conds.includes("restrained")) { did("restrained"); return; }   /* no attack and no manipulate action but to get free (Player Core, Restrained) */
      if (mortal && acts && H.emptyHanded?.(A)) { await H.arm(A); acts--; did("pick up"); }   /* what fell out of its hands as it went down */
      let eyes = null;   /* on a map of its own a hero aims only at what its player sees */
      const near = () => { s = H.snap(); me = body(s, who); return M.filter(id => !gone.has(id) && (eyes ? eyes[id] : s.tokens[who].sees?.[id] !== "undetected") /* nobody walks up to one lying in wait unseen (0.87.9) */).map(id => body(s, id)).filter(up).map(f => ({ ...f, d: Math.max(feetBetween(me, f), Math.abs((s.tokens[f.id].high ?? 0) - (s.tokens[who].high ?? 0))) })).sort((a, b) => a.d - b.d); };
      const list = POWERS.filter(p => (H.real?.() ? p.role !== "script" && H.can(A, p) : p.role === role) && p.cost <= acts), first = def.prefer && rnd() < (def.lean ?? .5) ? list.filter(p => def.prefer.includes(p.id)) : [], down = mortal ? P.filter(id => s.tokens[id] && !s.tokens[id].dead && s.tokens[id].hp <= 0) : [];
      let p = first.length ? first[Math.floor(rnd() * first.length)] : list[Math.floor(rnd() * list.length * 1.3)];   /* now and then none */
      /* a friend on the ground comes before everything else: the one it can reach, or walk to and still touch */
      if (down.length) { const mends = list.filter(x => x.ally && !x.wave), at = id => feetBetween(body(s, who), body(s, id)), can = mends.find(x => down.some(id => at(id) <= x.reach)); if (can) p = can; else { const x = mends.find(x => x.cost < acts), id = [...down].sort((a, b) => at(a) - at(b))[0], to = x && !held(me) && squaresBy(me, body(s, id), Object.keys(s.tokens).filter(i => i !== who).map(i => body(s, i)), 5, 25)[0]; if (to) { await H.move(H.token(who), to).catch(e => (turn.odd ??= []).push(`walk: ${e.message}`)); await settle(1500); acts--; s = H.snap(); me = body(s, who); did("stride", { to: me.square, meant: to, for: id }); p = at(id) <= x.reach ? x : p?.cost <= acts ? p : null; } } }
      /* a spell it keeps up: Sustained every round while it can (one action), before anything else but a friend on the ground */
      const holds = kept[who], up2 = holds?.round === turn.round - 1 && acts ? holds.p : null; if (up2) { const foes = near(), on = aim(up2, foes); did("sustain", { spell: up2.id }); await power(turn, { ...up2, again: true }, who, on, 0); acts--; holds.round = turn.round; if (p && (p.cost > acts || p.id === up2.id)) p = null; }
      function aim(p, foes) { let on = []; if (p.wave) { const nearBy = p.all ? [] : foes.filter(f => f.d <= p.reach && undead(f.id)).map(f => f.id), hurt = (p.all ? [...P, ...M] : P).filter(id => { const a = body(s, id); return !a.dead && a.hp < a.max && feetBetween(me, a) <= p.reach; }); if (nearBy.length + hurt.length > (p.all ? 0 : 1)) on = [...nearBy, ...hurt]; } else if (p.ally) on = P.map(id => body(s, id)).filter(a => !a.dead && a.hp < a.max && feetBetween(me, a) <= p.reach).sort((a, b) => a.hp / a.max - b.hp / b.max).slice(0, 1).map(a => a.id); else if (p.reach) on = foes.filter(f => f.d <= p.reach && (!p.undead || undead(f.id)) && !(p.once && demoralized.has(`${who}${f.id}`)))
          .filter((f, i, l) => !p.burst || feetBetween(l[0], f) <= p.burst).slice(0, p.foes ?? 1).map(f => f.id); return on; }
      if (def.map) return onMap();
      if (p) { const on = aim(p, near());
        if (on.length || p.kind === "shield") { if (p.once) demoralized.add(`${who}${on[0]}`); await power(turn, p, who, on, n); acts -= p.cost; if (p.attack) n++; if (p.sustain && !turn.powers.at(-1)?.error) kept[who] = { p, round: turn.round };
          /* a blaster blasts again, now with the multiple attack penalty */ if (p.kind === "blast" && acts >= p.cost && up(body(H.snap(), on[0]))) { await power(turn, p, who, on, n); acts -= p.cost; n++; } } }
      for (let g = 0; g < 6 && acts > 0; g++) { stopped(); const foe = near()[0]; if (!foe) break;
        const S = H.token(who).actor.system.actions.filter(x => x.type === "strike" && x.ready !== false).sort((a, b) => (a.slug === "basic-unarmed") - (b.slug === "basic-unarmed")), bow = S.find(x => x.item?.isRanged), use = bow && foe.d > 5 ? bow : S.find(x => !x.item?.isRanged); if (!use) break;
        if (use !== bow && foe.d > 5 || use === bow && foe.d > 60) { if (held(me) || me.conds.includes("prone")) break; const others = Object.keys(s.tokens).filter(id => id !== who).map(id => body(s, id)), to = squaresBy(me, foe, others, 5, 25)[0]; if (!to) break; await H.move(H.token(who), to).catch(e => (turn.odd ??= []).push(`walk: ${e.message}`)); await settle(1500); acts--; const at = body(H.snap(), who).square; did("stride", { from: me.square, to: at, meant: to }); if (at.join() === me.square.join()) break; continue; }
        if (n >= 2) break; const want = degreesFor([{ do: "strike" }], rnd)[0], t = H.token(foe.id), face = paid || natural ? null : faceFor(want, use.totalModifier + mapOf(n, H.agile(use)), H.ac(t)); await B.ask(PLAYER, "arm", { q: face ? { "*": [face] } : {} });
        const hit = await B.ask(PLAYER, "strike", { who, foe: foe.id, slug: use.slug, n }, 25000); did("strike", { item: use.slug, target: foe.id, n, from: me.square, degree: hit?.degree ?? null }); n++; acts--; if (hit?.damage && H.token(foe.id)) await H.applyCard(t, hit); await settle(900); await reactions(); }
      /** A turn on a map of its own: a friend on the ground first, then its powers or its weapon at whoever its player sees, else a Stride round what stands in the way. */
      async function onMap() {
        const speed = Number(A.system.movement?.speeds?.land?.value ?? A.attributes?.speed?.value) || 25, shoots = list.some(x => x.damage && !x.undead && !x.wave && x.reach > 5), done = new Set(); let help = p?.ally && down.length ? p : null;
        for (let g = 0; g < 8 && acts > 0; g++) { stopped(); if (!up(body(H.snap(), who))) return; eyes = await H.sees(M, who); const foes = near(), low = foes.filter(f => f.d <= 5);
          const can = help ? [help] : list.filter(x => x.cost <= acts && !done.has(x.id) && !(x.attack && n >= 2) && !(x.kind === "shield" && !low.length) && !(x.kind !== "shield" && !x.ally && !x.wave && !aim(x, foes).length) && !((x.ally || x.wave) && !aim(x, foes).some(id => { const b = body(s, id); return P.includes(id) && b.hp * 2 <= b.max; })));
          const S1 = low.length && n < 2 ? A.system.actions.filter(x => x.type === "strike" && x.ready !== false && !x.item?.isRanged).sort((a, b) => (a.slug === "basic-unarmed") - (b.slug === "basic-unarmed"))[0] : null, hurts = can.filter(x => x.damage && x.cost <= acts), pool = help || !shoots ? can : hurts.length ? hurts : can.filter(x => !["trip", "grapple"].includes(x.id)) /* one who casts or blasts does that first, and wrestles with nobody */, power1 = pool.length && (help || shoots || !S1) ? pool[Math.floor(rnd() * pool.length)] : null;
          if (power1) { const on = aim(power1, foes); help = null; if (!power1.attack || power1.once) done.add(power1.id); if (on.length || power1.kind === "shield") { if (power1.once) demoralized.add(`${who}${on[0]}`); await power(turn, power1, who, on, n); acts -= power1.cost; if (power1.attack) n++; if (power1.sustain && !turn.powers.at(-1)?.error) kept[who] = { p: power1, round: turn.round }; } else done.add(power1.id); continue; }
          if (S1) { const foe = low[0], t = H.token(foe.id); await B.ask(PLAYER, "arm", { q: {} }); const hit = await B.ask(PLAYER, "strike", { who, foe: foe.id, slug: S1.slug, n }, 25000); did("strike", { item: S1.slug, target: foe.id, n, from: me.square, degree: hit?.degree ?? null }); n++; acts--; if (hit?.damage && H.token(foe.id)) await H.applyCard(t, hit); await settle(900); await reactions(); continue; }
          if (held(me) || me.conds.includes("prone") || shoots && foes.some(f => f.d <= 30)) break;
          /* nobody in reach: toward the nearest it sees and can come at, else toward the nearest there is, since it charges the camp */
          const all = M.filter(id => !gone.has(id)).map(id => body(s, id)).filter(b => up(b) && (shoots || !(s.tokens[b.id].high > 5))).sort((a, b) => !eyes[a.id] - !eyes[b.id] || feetBetween(me, a) - feetBetween(me, b)); let go = null, to = null;
          for (const f of all.slice(0, 4)) { go = H.path(who, f.id, shoots && eyes[f.id] ? 30 : 5, speed); if (go) { to = f.id; break; } } if (!go) break;
          await H.move(H.token(who), go.to, go.via).catch(e => (turn.odd ??= []).push(`walk: ${e.message}`)); await settle(1500); acts--; const at = body(H.snap(), who).square; did("stride", { from: me.square, to: at, meant: go.to, for: to }); if (at.join() === me.square.join()) break; }
      }
    }
    /** A fallen hero's turn: the recovery check its player is asked for, pressed on the player's page and read (Player Core, Recovery Checks). */
    async function recovery(turn, who) {
      const t0 = H.snap().tokens[who], dying = t0?.conds.find(c => c.slug === "dying")?.value ?? 0; if (!t0 || t0.dead || !dying) return; const from = H.mark(); let card = null;
      for (let k = 0; k < 30 && !(card = H.recoveryCard(who)); k++) { stopped(); await H.sleep(200); }
      const pressed = !!card && await B.ask(PLAYER, "pressCard", { card, label: "Recovery Check", q: {} }).catch(() => false); await settle(2500); const events = H.since(from); H.keepCards(rec, events);
      turn.recovery = { who, base: H.token(who).actor?.system?.attributes?.dying?.recoveryDC ?? 10 /* Toughness makes it 9 */, asked: !!card, pressed: !!pressed, before: t0, after: H.snap().tokens[who], events }; }
    function undead(id) { return !!H.snap().tokens[id]?.traits?.includes("undead"); }
    /* a monster's own reaction is offered to the GM: taken or passed by the seed, and kept */
    async function reactions() { for (let q = 0; q < 6; q++) { const o = H.offers()[0]; if (!o) return; const pick = seeded(mix(seed, k, q))() < .7 ? "do" : "skip"; (rec.offered ??= []).push({ turn: k, token: o.token, pick }); await H.press(o.id, pick); await H.closed(o.id).catch(e => { rec.offered.at(-1).error = e.message; }); await settle(900); } }

    /** One of its powers, from the player's page, and who did what followed. */
    async function power(turn, p, who, targets, n = 0) {
      const S = { id: p.id, who, targets, n, before: H.snap(), from: H.mark() }; turn.powers.push(S); const face = 4 + Math.floor(seeded(mix(seed, k, p.id))() * 16);
      try { S.did = await B.ask(PLAYER, "act", { who, kind: p.kind, slug: p.slug, targets, actions: p.cost, again: !!p.again, n, face: !paid && !natural && p.roll === "check" ? face : null }, 25000); } catch (e) { S.error = e.message; }
      await settle(2000);
      /* a spell with a way of its own for the living, the undead or everybody near: its save and its roll are on that way's card */
      if (p.way != null && S.did?.card) { await B.ask(PLAYER, "cardButton", { card: S.did.card, action: "spell-variant", nth: p.way }).catch(e => { S.error = e.message; }); await settle(1500); S.did.card = H.since(S.from).filter(e => e.k === "msg" && game.messages.get(e.id)?.author?.name === PLAYER).at(-1)?.id ?? S.did.card; }
      if (p.wave) { S.mended = targets.filter(id => p.all || P.includes(id)); S.targets = targets = targets.filter(id => !S.mended.includes(id)); }
      /* a monster's save on a player's spell is the GM's press at a real table; the damage follows from the player's own card */
      if (p.roll === "save" && S.did?.card) { S.pressed = []; for (const id of targets) S.pressed.push(await H.rollSave(S.did.card, id)); await settle(2500);
        /* now and then the press gives no save at all (Fear, twice in 20 fights, 2026-12-27): looked for a while longer, then pressed once more */
        const rolled = id => !!H.savesOn(S.did.card)?.[id] || H.since(S.from).some(e => e.k === "save" ? e.token === id : e.k === "msg" && (m => m?.speaker?.token === id && m.flags?.pf2e?.context?.type === "saving-throw")(game.messages.get(e.id))); for (const id of new Set(targets)) { for (let k = 0; k < 6 && !rolled(id); k++) await settle(700); if (!rolled(id) && !targets.some((x, i) => x === id && targets.indexOf(x) !== i)) { (S.again ??= []).push(id); await H.rollSave(S.did.card, id); await settle(2500); } } if (p.damage) { await B.ask(PLAYER, "cardButton", { card: S.did.card, action: "spell-damage", ...(p.kind === "impulse" ? { link: "a.inline-roll[data-damage-roll]" } : {}) }).catch(e => { S.error = e.message; }); await settle(2500); } }
      /* a spell's attack is a button of its card, and on a hit so is its damage */
      if (p.roll === "attack" && p.kind === "spell" && S.did?.card) { let card = S.did.card; if (p.variants) { await B.ask(PLAYER, "cardButton", { card, action: "spell-variant" }).catch(e => { S.error = e.message; }); await settle(1500); card = H.since(S.from).filter(e => e.k === "msg" && game.messages.get(e.id)?.author?.name === PLAYER).at(-1)?.id ?? card; }   /* a spell cast in one of several ways (Ignition in melee, a projectile's kind) has its attack on the way's own card */ const press = action => B.ask(PLAYER, "cardButton", { card, action }).catch(e => { S.error = e.message; }); if (def.crit != null) await B.ask(PLAYER, "arm", { q: { "*": [seeded(mix(seed, k, "crit"))() < def.crit ? 20 : 11] } }); await press(n ? `spell-attack-${Math.min(n, 2) + 1}` : "spell-attack"); await settle(2000); const l = H.since(S.from); H.keepCards(rec, l); const m = l.filter(e => e.k === "msg").map(e => rec.msgs[e.id]).find(m => ["spell-attack-roll", "attack-roll"].includes(m?.type) && m.token === who); if (p.damage && ["success", "criticalSuccess"].includes(m?.outcome)) { await press("spell-damage"); await settle(1500); } }
      if (p.heals && S.did?.card) { await B.ask(PLAYER, "cardButton", { card: S.did.card, action: "spell-variant", nth: p.heals === true ? p.cost - 1 : p.heals.way }).catch(e => { S.error = e.message; }); await settle(1500); const last = H.since(S.from).filter(e => e.k === "msg").at(-1)?.id; await B.ask(PLAYER, "cardButton", { card: last, action: "spell-damage" }).catch(e => { S.error = e.message; }); await settle(1500); }
      if (p.roll === "save" && S.did?.card) S.saves = { ...Object.assign({}, ...[S.did.card, ...H.since(S.from).filter(e => e.k === "msg").map(e => e.id)].map(H.savesOn)), ...Object.fromEntries(H.since(S.from).filter(e => e.k === "save").map(e => [e.token, e.degree])), ...Object.fromEntries([...new Set(targets)].flatMap(id => { const m = H.since(S.from).filter(e => e.k === "msg").map(e => game.messages.get(e.id)).find(m => m?.speaker?.token === id && m.flags?.pf2e?.context?.type === "saving-throw" && m.flags.pf2e.context.outcome); return m && !H.savesOn(S.did.card)?.[id] ? [[id, m.flags.pf2e.context.outcome]] : []; })) };
      /* what rides on a hit comes a moment after its effect does (Tangle Vine's immobilized, 0.14.12) */
      if (p.roll === "attack" && (p.on || p.lasts)) { const m = H.since(S.from).filter(e => e.k === "msg").map(e => game.messages.get(e.id)?.flags?.pf2e?.context).find(c => /attack-roll$/.test(c?.type ?? "") && c.outcome), due = [...(p.on?.[m?.outcome] ?? []).map(x => [x].flat()[0]), ...(p.lasts?.on.includes(m?.outcome) ? ["persistent-damage"] : [])]; for (let i = 0; i < 8 && due.length && !due.every(x => targets.some(id => H.snap().tokens[id]?.conds.some(c => c.slug === x))); i++) await settle(500); }
      /* a blast's damage is put on by the Runner a moment after its roll (0.87.10) */
      if (p.roll === "attack" && H.ownHit) { const m = H.since(S.from).filter(e => e.k === "msg").map(e => game.messages.get(e.id)).find(m => m?.isDamageRoll && m.speaker?.token === who), t = m && H.token(targets[0]); if (t?.actor?.type === "npc") await H.ownHit(m, t); }
      S.after = H.snap(); S.events = H.since(S.from); H.keepCards(rec, S.events); if (p.wave && p.all) { await B.ask(PLAYER, "cardButton", { card: S.did?.card, action: "spell-damage" }).catch(e => { S.error = e.message; }); await settle(2000); S.after = H.snap(); S.events = H.since(S.from); H.keepCards(rec, S.events); }
      if (p.wave) { const m = S.events.filter(e => e.k === "msg").map(e => rec.msgs[e.id]).find(m => m?.type === "damage-roll" && m.token === who), total = m?.rolls[0]?.total ?? 0; S.gave = total; const walled = S.events.filter(e => e.k === "msg").flatMap(e => game.messages.get(e.id)?.flags?.["angel-conditions-manager"]?.spellDamage?.walled ?? []); S.passed = S.mended.filter(id => outOfWave(S.before.tokens[id], p, walled)); if (walled.length) S.walled = walled; for (const id of S.mended.filter(id => !S.passed.includes(id))) if (total && S.after.tokens[id]?.hp === S.before.tokens[id]?.hp && H.token(id)) { (S.mendedByHand ??= []).push(id); const was = H.snap().tokens[id]; await H.heal(H.token(id), total); await settle(1500); S.after.tokens[id] = H.snap().tokens[id]; if (was.hp <= 0) S.rose = true; } }
      S.lost = Object.fromEntries(targets.map(id => [id, (S.before.tokens[id]?.hp ?? 0) - (S.after.tokens[id]?.hp ?? 0)])); S.found = judgePower(S, p, rec.msgs); if (S.error) S.found.push({ check: "RIG", sev: "unsure", sig: `the stand-in couldn't use ${p.id}: ${S.error.slice(0, 60)}`, item: p.id });
      /* what no mod did is done by hand, as the GM would, so the fight goes on as it should; it is counted, and nothing is expected of whoever ends it */
      if (["check", "attack"].includes(p.roll) && S.outcome) for (const id of targets) { const w = (p.on?.[S.outcome] ?? []).filter(x => !cantBe(S.before.tokens[id], [x].flat()[0]) && !S.after.tokens[id]?.conds.some(c => c.slug === [x].flat()[0])); if (w.length) { S.byHand = w; await H.give(H.token(id).actor, w); } }
      if (p.roll === "attack" && S.found.some(f => f.sev === "handed" && f.check === "P-5")) { const m = S.events.filter(e => e.k === "msg").map(e => e.id).find(id => rec.msgs[id]?.type === "damage-roll" && rec.msgs[id].token === who); if (m && H.token(targets[0])) { S.byHand = [...(S.byHand ?? []), "damage"]; await H.applyCard(H.token(targets[0]), { damage: m, outcome: S.outcome, twice: S.twice }); } }
      if (p.roll === "save") { const m = S.events.filter(e => e.k === "msg").map(e => e.id).find(id => rec.msgs[id]?.type === "damage-roll" && rec.msgs[id].token === who); for (const f of S.found.filter(f => f.sev === "handed" && f.check === "P-5")) { const times = { success: .5, failure: 1, criticalFailure: 2 }[S.saves?.[f.token]]; if (m && times && H.token(f.token)) { S.byHand = ["damage"]; await H.applyCard(H.token(f.token), { damage: m, outcome: S.saves[f.token], times }); } } }
      if (p.heals && !S.error && S.found.some(f => f.sev === "handed")) { const m = S.events.filter(e => e.k === "msg").map(e => e.id).find(id => rec.msgs[id]?.type === "damage-roll"); if (m) { S.byHand = ["healing"]; await H.applyCard(H.token(targets[0]), { damage: m, outcome: "success" }); } }
      turn.loose = [...(turn.loose ?? []), ...(S.found.some(f => f.sev === "handed") ? targets : [])];
    }
  }
  let tending = null; const pressed = new Set(), missed = new Map();
  /** One fight that always comes back with its record: a throw is its end, and one with no sign of life for four minutes is given up. What it left is then cleared,
      each part for itself and only for so long, so nothing that hangs keeps the next fight from starting. */
  async function one(def, o) {
    O.rec = null; O.beat = Date.now(); let rec, watch, thrown = null; const dead = new Promise((_, no) => { watch = setInterval(() => { if (Date.now() - O.beat > (O.dead ?? DEAD)) no(Object.assign(new Error(`no sign of life at ${O.at ?? "the start"}`), { hung: true })); }, Math.min(5000, (O.dead ?? DEAD) / 4)); });
    const going = play(def, o); going.catch(() => {});
    try { rec = await Promise.race([going, dead]); } catch (e) { if (e.message === "stopped" && !O.rec) throw e; if (e.hung) fightNo++; thrown = e; }
    finally { clearInterval(watch); B.back = false; }
    if (rec?.paid || o.paid && O.rec?.paid) { const x = rec ?? O.rec, l = H.fighting?.() ? H.uses() : []; if (l.length > x.uses.length) x.uses = JSON.parse(JSON.stringify(l)); }
    /* what was hung may still answer (a connection that comes back): nothing new is begun until the old fight has let go, and if it never does the run ends */
    let loose = false; if (thrown?.hung) { O.loose = going; const free = going.then(() => {}, () => {}).then(() => { if (O.loose === going) O.loose = null; }); loose = await Promise.race([free.then(() => false), new Promise(r => setTimeout(() => r(true), O.wait ?? 300000))]); }
    rec ??= O.rec ?? { id: `bout/${def.id}/${o.seed}${wayOf({ ...o, real: H.real?.() })}`, auto: !!o.auto, creature: def.id, def, seed: o.seed, rounds: o.rounds, dirt: !!o.dirt, versions: H.versions(), roles: {}, msgs: {}, turns: [], edges: [], meter: [], started: O.beat };
    if (thrown) { rec.end = thrown.message === "stopped" ? "stopped" : thrown.hung ? "hung" : "error"; rec.stall = thrown.message; if (loose) rec.loose = true; if (thrown.guard) rec.guard = true; }
    const part = async (what, f, ms = 30000) => { try { return await within(Promise.resolve().then(f), ms, what); } catch (e) { (rec.cleanup ??= []).push(`${what}: ${e.message}`); return null; } };
    for (const p of [BRIDGE, PLAYER]) await part(`${p}'s dice`, () => B.ask(p, "seed", { s: null })); B.rand = null; B.q = {}; if (o.dirt) await part("the dirt", () => soil(false)); pressed.clear(); missed.clear();
    rec.errors = { gm: B.errors.splice(0), bridge: await part("the Runner's errors", () => B.ask(BRIDGE, "errors")) ?? [], player: await part("the player's errors", () => B.ask(PLAYER, "errors")) ?? [] }; rec.windows = { gm: B.answerNow("windows"), bridge: await part("the Runner's windows", () => B.ask(BRIDGE, "windows")) ?? [] }; await part("closing them", () => B.ask(BRIDGE, "shut"));
    rec.noise = H.noise(rec).map(f => ({ ...f, creature: "any" })); const ids = H.since(0).filter(e => e.k === "msg").map(e => e.id); H.tapeOff(); await part("ending the fight", () => H.endFight(), 60000); await part("sweeping the cards", () => H.sweep(ids), 60000 + ids.length * 1000); rec.ms = Date.now() - rec.started; return rec;
  }
  async function keepUp(P, M, long) { for (const id of P) { const a = H.token(id)?.actor; if (!a) continue; const h = a.system.attributes.hp; if (h.value < h.max || h.temp < 30) await a.update({ "system.attributes.hp.value": h.max, "system.attributes.hp.temp": 60 }); for (const s of ["dying", "unconscious", "wounded", "doomed"]) if (a.hasCondition(s)) await a.decreaseCondition(s, { forceRemove: true }); }
    if (long) for (const id of M) { const t = H.token(id), h = t?.actor?.system.attributes.hp; if (h && h.value > 0 && (h.value < h.max || h.temp < 40)) await H.setHp(t.actor, h.max + 80); } await H.quiet(700); }

  /* ---- the messy table (T-2): wrong tokens selected and targeted, a window open, a long chat ---- */
  async function soil(on) {
    if (on) { const l = canvas.tokens.placeables.filter(t => t.actor); l.slice(-2).forEach((t, n) => t.control({ releaseOthers: n === 0 })); canvas.tokens.setTargets(l.slice(0, 2).map(t => t.id), { mode: "replace" });
      if (!O.box) { O.box = new foundry.applications.api.DialogV2({ window: { title: "bench dirt" }, content: "<p>Left open on purpose.</p>", buttons: [{ action: "ok", label: "OK" }], modal: false }); await O.box.render(true); } }
    else { canvas.tokens.releaseAll(); canvas.tokens.setTargets([], { mode: "replace" }); await O.box?.close().catch(() => {}); O.box = null; }
  }
  async function litter(n) { for (let k = 0; k < n; k += 25) { await ChatMessage.createDocuments(Array.from({ length: Math.min(25, n - k) }, () => ({ content: "<p>An old card.</p>", flags: { world: { bench: "dirt" } } }))); await H.sleep(700); } }
  const tidy = () => H.sweep(game.messages.filter(m => m.flags?.world?.bench === "dirt" && ["Angel", "Angel Bridge", "Test Player"].includes(m.author?.name)).map(m => m.id));

  /* ---- a run ---- */
  const T_OF = f => f.check === "RIG" && f.item ? ["T-7"] : ["C-9", "C-2"].includes(f.check) && /player/.test(f.sig) ? ["T-7"] : ["C-2", "C-5", "C-6", "C-7", "C-9", "C-13", "L-0", "L-1"].includes(f.check) ? ["T-3", "T-4"] : ["P-5", "P-8", "P-9"].includes(f.check) ? ["T-7"] : ["T-3"];
  const judged = rec => { try { return [...judgeBout(rec), ...(rec.cleanup ?? []).map(w => ({ check: "RIG", sev: "unsure", sig: `not cleared up after the fight: ${w.replace(/\d+/g, "#")}`, step: null, item: null, want: null, got: w, creature: rec.id, turn: 0, where: `${rec.id}@0` }))]; } catch (e) { rec.judgeError = `${e.message} ${(e.stack ?? "").split("\n")[1] ?? ""}`; return [{ check: "RIG", sev: "unsure", sig: `the judge itself failed: ${e.message.slice(0, 80)}`, step: null, item: null, want: null, got: rec.judgeError, creature: rec.id, turn: 0, where: `${rec.id}@0` }]; } };
  const count = (t, more) => { B.book.count(t, more); const n = (O.marks[t] ??= { state: "run", n: {} }).n; for (const [k, v] of Object.entries(more)) n[k] = (n[k] ?? 0) + v; };
  /** own: a fight that isn't in BOUTS, { id, map, party, few }: on a map that is there, with the monsters that stand on it. first: after the first paid answer it waits until O.hold is taken off. agreed: the dollars Rhea said yes to, when that is more than PAID_MOST.
      paid: null, or a list of ways (["rule", "opus"]) each fight is played once with; most: dollars for the whole run, counted from the fights' own record; perHour: the API calls it keeps under. ids: which of BOUTS; seeds: each fight once a seed; minutes: no new fight after so long. It ends by itself. */
  O.run = async ({ own = null, first = false, agreed = PAID_MOST, runId = `bouts-${Date.now().toString(36)}`, ids = own ? [own.id] : BOUTS.map(b => b.id), seeds = [1], rounds = 4, minutes = 240, dirt = false, long, autoEvery = 0, natural = false, mortal = false, worn = 1, skip = [], paid = null, push = null, most = 0, perHour = 110 } = {}) => {
    if (B.busy()) return "already running"; H.guard(); if (away()) return away(); if (natural && (autoEvery !== 1 || paid)) return "natural dice are for fights on Auto: autoEvery 1, not paid"; if (mortal && !natural && !paid) return "a mortal fight falls as the dice fall: natural, on Auto"; if (paid && !(most > 0)) return "a paid run needs its most, in dollars"; if (paid && most > agreed && !H.standIn) return `one run spends $${agreed} at most: tell the price of a larger batch first`; O.on = true; O.stop = false; const used = await Promise.resolve(H.taken?.(runId)).catch(() => false); O.on = false; if (O.stop) return "stopped"; if (used) runId = `${runId}-${Date.now().toString(36)}`;   /* its files would be written over */ Object.assign(O, { on: true, stop: false, done: [], findings: [], error: null, marks: {}, told: {}, looked: {}, unsaved: [], runId, started: Date.now(), ended: null, versions: H.versions(), stalls: 0, uses: O.uses ?? [], spent: 0, silent: 0, hold: !!(paid && first) }); Object.assign(W, { stop: false, runId, dir: null, groups: {}, handed: {}, stalls: [] }); const end = Date.now() + minutes * 60000; let wedged = 0;
    try { await ready(dirt);
      let nth = 0; for (const seed of seeds) for (const id of ids) for (const way of paid ?? [null]) { const auto = !way && autoEvery > 0 && ++nth % autoEvery === 0; if (skip.includes(`bout/${id}/${seed}${wayOf({ auto, natural, mortal, worn, paid: way, real: H.real?.() })}`)) continue; if (paid && O.spent >= most - .1) return "the money is spent"; if (O.stop) return "stopped"; if (Date.now() > end) return "out of time"; if (wedged >= 3) return O.error = "three fights in a row got stuck"; const plain = own?.id === id ? own : BOUTS.find(b => b.id === id), def = plain && push ? { ...plain, ...push, id } : plain; if (!def) throw new Error(`no fight ${id}`);   /* push: { prefer, lean, crit, tries }: tries counts a monster's own moves from below nothing, so they come up more ({ "ability:shove": -3 }); which powers the heroes reach for, how often, and how often their attack spells roll a 20 (else 11) */
        const gone = await silent(end); if (gone) return O.stop ? "stopped" : O.error = `${gone}'s page has no tester or doesn't answer: load it again`;
        const rec = await one(def, { seed, rounds, dirt, auto, natural, mortal, worn, ...(way ? { paid: way, most: most - O.spent, perHour } : {}), until: way ? end : end + 600000, ...(long === undefined ? {} : { long }) }); if (way) { O.uses.push(...(rec.uses ?? [])); O.spent += costOfUses(rec.uses); } await take(rec); wedged = ["wedged", "error", "hung"].includes(rec.end) ? wedged + 1 : 0; if (rec.end === "stopped") return "stopped"; if (rec.loose) return O.error = "a fight hung and never let go: load the pages again"; if (rec.end === "the API stopped") return O.error = rec.stall; if (rec.guard || /Someone else is in|runs in PF2 Test only/.test(rec.stall ?? "")) return O.error = rec.stall; }
      return "finished"; } catch (e) { O.error = `${e.message} ${(e.stack ?? "").split("\n")[1] ?? ""}`; return O.error; }
    finally { await leave(dirt); if (O.left.length) O.error = [O.error, `left behind: ${O.left.join("; ")}`].filter(Boolean).join(". "); O.on = false; O.ended = Date.now(); await save(); }
  };
  async function take(rec) {
    rec.findings = judged(rec); addLooked(O.looked ??= {}, rec.looked); addLooked(B.book.looked ??= {}, rec.looked); O.last = rec; const steps = rec.turns.reduce((n, t) => n + t.subs.reduce((m, s) => m + s.steps.length, 0), 0), more = { fights: 1, turns: rec.turns.length, steps };
    const ends = rec.edges.filter(E => E.before.tokens[E.from]?.conds.length || E.before.tokens[E.to]?.shield?.raised).length; if (ends) count("T-4", { "turn changes with something to end": ends }); /* a long fight counts for T-3 only when it came to its last round and its steps were timed: then what piles up was judged */
    if (rec.meter.length >= 12 && rec.end === `${rec.rounds} rounds` && rec.meter.filter(m => m.stepMs?.length).length >= 8) count("T-3", { ...more, rounds: rec.meter.length }); else if (rec.rounds >= 12) count("T-3", rec.auto && rec.end === `${rec.rounds} rounds` ? { ...more, "on Auto, no step timed": 1 } : { "not judged to the end": 1 }); if (rec.dirt) count("T-2", more); const pw = rec.turns.flatMap(t => t.powers).filter(p => !p.error); if (pw.length) count("T-7", { powers: pw.length });
    O.stalls += rec.stalls ?? 0; const file = `${rec.id.replace(/\//g, "-")}.json`; let n = 0; for (const f of rec.findings) { H.handled(f); O.findings.push({ check: f.check, sev: f.sev, sig: f.sig, where: f.where, t: [...T_OF(f), ...(rec.dirt ? ["T-2"] : [])], creature: f.creature, item: f.item, want: f.want, got: f.got, replay: { rounds: rec.rounds, long: rec.long, dirt: rec.dirt, auto: rec.auto, ...(rec.real ? { real: true } : {}), ...(rec.natural ? { natural: true } : {}), ...(rec.paid ? { paid: rec.paid } : {}), end: rec.end, turns: rec.turns.length } }); B.book.add(f, O.findings.at(-1).t); n += f.sev === "fault"; }
    let told = { facts: {} }; try { told = toldOf([rec]); } catch (e) { H.say("told", e.message); } O.told ??= {}; for (const [k, v] of Object.entries(told.facts)) { const t = O.told[k] ??= { had: 0, told: 0, missed: [] }; t.had += v.had; t.told += v.told; t.missed.push(...v.missed.slice(0, Math.max(0, 20 - t.missed.length))); } if (told.packets) count("T-5", { packets: told.packets, facts: Object.values(told.facts).reduce((n, v) => n + v.had, 0), "not told": Object.values(told.facts).reduce((n, v) => n + v.had - v.told, 0) });
    B.book.ends.push({ id: rec.id, end: rec.end, turns: rec.turns.length }); B.book.stalls += rec.stalls ?? 0;
    O.done.push({ id: rec.id, end: rec.end, rounds: rec.meter.length, turns: rec.turns.length, steps, faults: n, stalls: rec.stalls ?? 0, ms: rec.ms, file, ...(rec.paid ? { paid: rec.paid, cost: costOfUses(rec.uses), noAnswer: rec.noAnswer ?? 0 } : {}) }); await store(file, slim(rec)); if (rec.paid) await store(`think-${file}`, thinksOf(rec)); await save();
  }
  /** A page that reloaded or dropped: waited for, five minutes at most, and then named. Its silence isn't a stuck fight. */
  async function silent(end) { for (const until = Math.min(end, Date.now() + (O.wait ?? 300000)); ;) { let who = null; for (const p of [BRIDGE, PLAYER]) if (await B.ask(p, "windows").then(() => false, () => true)) { who = p; break; } if (!who || O.stop || Date.now() > until) return who; O.at = `waiting for ${who}'s page`; await H.sleep(10000); } }
  const store = async (file, data) => { for (let n = 0; ; n++) try { return await within(H.upload(file, data), 60000, "the upload"); } catch (e) { H.say("upload", file, e.message); if (n) { O.unsaved.push(`${file}: ${e.message}`); return; } } };
  const save = async () => { const r = reportOf({ marks: O.marks, findings: O.findings, versions: O.versions, stalls: O.stalls, ends: O.done, left: O.left, unsaved: O.unsaved, looked: O.looked }); O.report = r.text; await within(H.upload("state.json", { runId: O.runId, spent: O.spent, calls: (O.uses ?? []).length, done: O.done, marks: O.marks, told: O.told, looked: O.looked, findings: [...O.findings].sort((a, b) => (b.sev === "fault") - (a.sev === "fault")).slice(0, 2000), findingsInAll: O.findings.length, versions: O.versions, ended: O.ended ?? null, report: r.text }), 60000, "the upload").catch(e => H.say("save", e.message)); };
  const away = () => O.loose ? "a fight that hung hasn't let go yet: load the pages again" : H.active?.() === false ? "this page isn't the active GM, so its dice wouldn't be the monsters'" : null;
  /** The world as it was before: each part for itself, and only for so long. */
  const leave = async dirt => { await clearUp(dirt); if (O.left.some(x => VISIT.test(x))) O.later = later(dirt).catch(e => H.say("later", e.message)); };
  /* somebody came in, so nothing of the world was touched: once they have been gone for a minute, what is ours is cleared after all. Not when a new run has begun or the page was told to quit */
  const VISIT = /Someone else is in the world/, later = async dirt => { await H.sleep(1000); let gone = 0; for (let n = 0; n < 120; n++) { await H.sleep(15000); if (B.stopped || B.busy() || O.on) return; try { H.guard(); gone++; } catch { gone = 0; } if (gone >= 4) { O.on = true; try { await clearUp(dirt); } finally { O.on = false; } if (!O.left.length) O.error = "somebody came in: stopped, and cleared up after they left"; return; } } };
  const clearUp = async dirt => { O.left = []; for (const [what, f, ms] of [["the fight", () => H.endFight(), 60000], ["the board", async () => { const bad = await H.clear?.(); if (bad?.length) throw new Error(bad.join(", ")); }, 120000], ["the map", () => H.unseat?.(), 90000], ["the dirt", () => soil(false), 15000], ["the pause", () => H.rest(), 15000], ["old cards", () => dirt && tidy(), 300000], ["the roll windows", () => B.dialogs(true), 15000]]) await within(Promise.resolve().then(f), ms, what).catch(e => { O.left.push(`${what} (${e.message})`); H.say("leave", what, e.message); }); };
  const ready = async dirt => { await within(B.show(), 60000, "the scene"); await within(B.dialogs(false), 15000, "the roll windows"); if (dirt) await within(litter(300), 120000, "the old cards"); };
  O.halt = () => { O.stop = true; return "stopping"; };
  /** The planted faults, in one fight: which were caught, and by what else. */
  O.prove = async ({ id = "dead", seed = 5, rounds = 3, plants } = {}) => { const rec = await O.play(id, { seed, rounds, long: true, plants: plants ?? Object.keys(PLANTS) }), p = rec.plant; if (!p) return O.proved = { planted: [], end: rec.end, why: rec.stall ?? "the fight never came to its end" }; delete rec.plant; rec.planted = p.result(rec.findings); O.last = rec; await H.upload(`prove-${id}-${seed}.json`, slim(rec)).catch(() => {}); return O.proved = { planted: rec.planted, left: p.left(), end: rec.end, other: rec.findings.filter(f => !rec.planted.some(x => x.turn === f.turn)).map(f => [f.check, f.sev, f.sig, f.where]) }; };
  O.play = async (id, o) => { if (B.busy()) throw new Error("already running"); if (away()) throw new Error(away()); if (o.natural && !o.auto) throw new Error("natural dice are for fights on Auto"); if (o.paid) throw new Error("a paid fight is played by run, which keeps to its most"); O.on = true; O.stop = W.stop = false; try { await ready(o.dirt); const rec = await one(BOUTS.find(b => b.id === id), o); rec.findings = judged(rec); return O.last = rec; } finally { await leave(o.dirt); O.on = false; } };
  /** The same fight from its seed, and whether the same finding comes again. `replay` in a finding: how that fight was played (long, dirty, on Auto). */
  O.replay = async ({ id, seed, rounds, check, sig, replay = {} }) => { if (replay.paid) return { again: null, says: "a paid fight has no seed for its plans: read them in its think file" }; if (!!replay.real !== !!H.real?.()) return { again: null, says: replay.real ? "it was fought with other sheets: B.table(true) first" : "it was fought with the bench's five: B.table(false) first" }; const rec = await O.play(id, { seed, ...replay, rounds: rounds ?? replay.rounds }); const again = rec.findings.some(f => f.check === check && f.sig === sig), same = !replay.end || (rec.end === replay.end && rec.turns.length === replay.turns);
    return { again, says: again ? "the same finding came again" : same ? "played the same way and it didn't come again" : "not replayed: the fight went another way", end: rec.end, turns: rec.turns.length }; };
  O.status = () => ({ on: O.on, ...(O.spent ? { spent: Math.round(O.spent * 1000) / 1000, callsLastHour: lastHour(O.uses, Date.now()) } : {}), run: O.runId, at: O.at, beat: O.beat ? Math.round((Date.now() - O.beat) / 1000) : null, done: O.done, findings: O.findings.length, faults: O.findings.filter(f => f.sev === "fault").length, error: O.error, unsaved: O.unsaved, minutes: O.started ? Math.round(((O.ended ?? Date.now()) - O.started) / 60000) : null });
}
