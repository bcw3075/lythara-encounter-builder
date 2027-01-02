/* THE LAYERS OF A MIND (2026-12-30, the owner's design: "give every tag a mind and rules and build a layer system that fits any combo"; "an orc and a goblin are going to have a lot of the same tags but they behave differently"). On with SIM_LAYERS=1, in a real place only.
   A creature takes the entries of all its tags, the broad ones first, its people last. An entry may
     fill   answer the lines on which the creature's own written nature is silent (the names are natures/schema.mjs's): what the creature's own entry says always wins, and of two entries the later one
     ways   add a way of fighting
     pull   lean on whom it goes for: points on top of its nature's, by what it can see (intent.mjs: goesFor)
     danger how much it minds a dangerous place, now: a factor (brains.mjs: turnWorth), by the state of the fight
     offers whole turns for the list it weighs (modules.mjs), and pays: how much more it likes a shared module's
   Nothing here goes over the rules, the mindless, or the owner's rule about the fallen: those are held elsewhere, for everybody. An entry that says nothing about behaviour is there and empty, so that none is forgotten. All numbers are FIRST GUESSES. */
import { st, up } from "./engine.mjs";

const friends = i => { let n = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === st.side[i] && up(j) && !st.gave[j]) n++; return n; }, foes = i => { let n = 0; for (let j = 0; j < st.n; j++) if (st.side[j] !== st.side[i] && up(j)) n++; return n; };
/** Three states a band can be in, as each of its own sees it: it is as many as they are, or more, and most of it stands; it is fewer, or under half of it stands; between the two. */
export const mood = i => { let all = 0; for (let j = 0; j < st.n; j++) if (st.side[j] === st.side[i]) all++; const f = friends(i); return f >= foes(i) && 3 * f >= 2 * all ? 1 : f < foes(i) || 2 * f < all ? -1 : 0; };

export const TAGS = {
  humanoid: {}, human: {},
  /* Player Core 452 (Traits 531): "relatively low intelligence", no speech. It hunts or defends itself and saves its skin: where its own entry is silent it leaves when badly hurt, and in a corner it bites */
  animal: { fill: { givesUp: "when badly hurt", cornered: "makes a last stand" } },
  /* no tag of its own: known by "Pack Attack". Monster Core, "Wolf" (MonsterFamilies 485): they "prefer to attack the weakest or most vulnerable prey they can find"; round them first (modules.mjs: ring), then in on whoever stands apart or a packmate is already at, and a bite and away while the pack isn't there yet */
  "pack hunter": { is: c => !!c.pack && c.mind === "animal", pull: (i, j, see) => 1.5 * see.apart(i, j) + 1 * Math.min(2, see.onIt(i, j)), offers: ["in and out"] },
  /* no tag of its own: an animal with venom in its bite, and no pack. What lives in rubble and cracks doesn't run across a cellar at four armed people: where a fight finds it hidden it stays there until somebody comes within a rush of it or hurts it, each for itself (intent.mjs: crouches). A snake that slinks bites once and is gone: the venom does the rest (2027-01-02) */
  "venomous hider": { is: c => !process.env.SIM_NO_CROUCH && c.mind === "animal" && !c.pack && !c.strikes?.some(s => s.web) && !!c.strikes?.some(s => !s.ranged && s.riders?.some(r => r.ill?.kinds?.includes("poison"))), crouches: true },
  "slinking snake": { is: c => !process.env.SIM_NO_BITEOUT && c.mind === "animal" && !!c.slinks, offers: ["in and out"], pays: { "in and out": 2 } },
  /* Player Core 462 (Traits 722): dead already, moved by void energy. It fears nothing for itself and has no terms to offer; one with a mind and other habits says so in its own entry */
  undead: { fill: { temper: "steady", givesUp: "never", cornered: "never yields" } },
  /* Player Core 454 (Traits 563), Monster Core, "Animated Object" (MonsterFamilies 360): made for a task, many "serve as guardians" */
  construct: { fill: { temper: "steady", givesUp: "never", cornered: "never yields" } },
  /* the rules say how these fight, and the engine holds it: no mind, no lesson, no plan; over whoever it covers; whatever moves nearest */
  mindless: {}, swarm: {}, ooze: {}, skeleton: {}, zombie: {}, ghoul: {},
  /* Monster Core, "Goblin" (MonsterFamilies 422): "impetuous and vicious creatures who delight in wreaking havoc", "revel in playing malicious tricks on taller humanoids", "they fearlessly attack larger creatures"; Ancestries 4: they "live in the moment", bond closely with allies.
     So: a crowd round whoever is easy, in and out, a trick where a blow would do; brave while they are many, gone when they aren't */
  goblin: { fill: { temper: "wild", givesUp: "when badly hurt", cornered: "yields", leader: "obeys while it suits" }, ways: ["strikes and slips back"],
    pull: (i, j, see) => 1 * see.apart(i, j) + 1 * (see.looks(i, j) < 1) + 2.5 * Math.min(2, see.onIt(i, j)) - .5 * see.hard(i, j),
    danger: i => mood(i) > 0 ? .5 : mood(i) < 0 ? 1.8 : 1, pays: { "squeeze past": 2, "in and out": 2 }, offers: ["in and out", "gang up"], opening: 1, tricks: true /* a hero on his back is a joke that pays by itself: he must get up before he can come after it */ },
  /* Monster Core, "Orc" (MonsterFamilies 454): "orcs revel in testing their strength against worthy foes"; Ancestries 19: pain "borne with stoicism", scars are signs of victories, "dying in glorious combat" before a mundane death, blunt honesty; Bestiary, family 80: "might makes right".
     So: it picks the strongest and stays on that one, face to face, says so, answers whoever hurt it, and doesn't give ground */
  orc: { fill: { temper: "proud", givesUp: "only when alone and badly hurt", cornered: "never yields", leader: "obeys a stronger one grudgingly" },
    pull: (i, j, see) => 2.2 * see.hard(i, j) + 2 * (j === see.aim(i)) + 2 * (j === see.stung(i)),
    danger: i => 2 * st.hp[i] < st.mx[i] ? 0 : .15, offers: ["face to face", "go to them"] }
};
const ON = !!process.env.SIM_LAYERS, NONE = [], memo = new Map();
/** The entries of a card, the broad ones first. */
export const layersOf = c => { if (!ON) return NONE; let l = memo.get(c); if (!l) memo.set(c, l = Object.keys(TAGS).filter(t => TAGS[t].is ? TAGS[t].is(c) : (c.traits ?? NONE).includes(t)).map(t => TAGS[t])); return l; };
/** The picks of a nature with its silent lines answered: how many were, in `filled`. */
export function answered(card, p, SILENT) { const l = layersOf(card); if (!l.length) return p; const o = { ...p }, had = new Set(Object.keys(p).filter(k => p[k] !== SILENT && p[k] !== undefined)); for (const e of l) { for (const [k, v] of Object.entries(e.fill ?? {})) if (!had.has(k)) o[k] = v; for (const w of e.ways ?? []) if (!(o.ways ?? []).some(x => x.is === w)) o.ways = [...o.ways ?? [], { is: w }]; } return o; }
export const pullOf = (i, j, see) => { let v = 0; for (const e of layersOf(st.card[i])) if (e.pull) v += e.pull(i, j, see); return v; };
export const dangerOf = (i, v) => { for (const e of layersOf(st.card[i])) if (e.danger) v = e.danger(i); return v; };
export const payOf = (c, id, v) => { for (const e of layersOf(c)) v = e.pays?.[id] ?? v; return v; };
/** Has it had enough of its leader's plan: a people for whom one holds for the opening only. */
export const shrugs = i => layersOf(st.card[i]).some(e => e.opening && st.round > e.opening);
/** Does it stay in its hole until somebody is near? */
export const crouching = c => layersOf(c).some(e => e.crouches);
/** It lies in its hole, unhurt, and nobody has noticed it: what becomes of the others isn't its business, and the hole is the safest place it knows (fear.mjs, intent.mjs: doubts) */
export const inHole = i => ON && !!st.hid[i] && st.hp[i] >= st.mx[i] && crouching(st.card[i]);
/** Does it trip for the trip's own sake? */
export const tricky = c => layersOf(c).some(e => e.tricks);
export const offersOf = c => layersOf(c).flatMap(e => e.offers ?? NONE);
