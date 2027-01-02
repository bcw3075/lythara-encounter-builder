/* What a monster can perceive, and the packet a thinker gets for its turn. Pure: no Foundry globals. The glue in fight.mjs gathers live values on the
   runner, with the fight scene open. Rules: Perception and Detection https://2e.aonprd.com/Rules.aspx?ID=2400, Light https://2e.aonprd.com/Rules.aspx?ID=2401.
   Monsters act only on this, so nothing here may carry a player's numbers: see packetOf. */
export const PACKET_SCHEMA = 39;   /* 39 since 0.88.0: "perch", better squares to shoot from and squares to run back to; 38 since 0.87.9: "heardFear" on a foe, `you.stealth.noSignFrom`, `you.extraAction`; 37 since 0.87.3: "openings", where one with nobody in sight could step out for a shot; 36 since 0.87.0's traps (`traps`); 35 since 0.87.0's leak check: no foe in "together"'s order in round 1, a barrier's looks instead of its numbers; 34 since 0.87.0: "hears", the fight it can't see; 33 since 0.86.0's mend: "notAt" on an ability; 32 since 0.86.0: "here", "steps", "canClose" and "via" in "flank"; 31 since 0.85.0: "shaken", what has just frightened it and what steadies it; 30 since 0.82.0: "together" tells friends still up who went for the foe ("struck") from those who no longer fight ("gone"), and names a square that flanks it ("flank"); 29 since 0.80.1: "together" tells who fights that foe ("on") from who only has it in reach ("ready"); 28 since 0.80.0: "together", its side's attack this round as it can see it; 27 since 0.78.0: "heldBy" on "you", an ally or a perceived creature (labels, or "you"), an ally's size, an ability's area that is the monster's own space; 26 since 0.77.1: a flank square can say "outOfReach" (the flanked foe can't hit it there); 25 since 0.76.0: "you" says whom it has swallowed (labels), an ability its running aura; 24 since 0.75.0: "you" has its own weak, resist, immune, senses, traits and being, whom it is fleeing from or confused at, and a Strike its reload, loaded and hands; an ability can say "req" (what it requires: "checked" or "judge") and "gm" (its card goes to the GM), and one done as its moves and Strike "runs" (how) */   /* 23 since 0.73.0: "you" can hold "risks", what its own conditions cost it */   /* 22 since 0.67.0: an ability's "area" can say "actions" (a troop's attack, 1 to 3) and "catches" (foes only), and more abilities are "recharging"; 21 since 0.66.0: "bestAims" on a harmful area spell or area ability (the aims from where it stands that catch the most foes and no friend);  20 since 0.65.0: Battle Medicine ("medicine") and healing consumables ("heals", id "use-<slug>") among the abilities, an ally's "bmImmune";  19 since 0.49.0: Retch and Escape among the abilities ("retch", "escape"); 18 since 0.48.0: an ability's own "area" and Raise a Shield ("shield"), formulas worked out and "basic" kept in its text; 17 since 0.47.1: "door" on a closed door in ground.walls, "k" rock with cover on a burrower's ground; 16 since 0.47.0: a spell's "vital" (Heal, Harm and their kin by actions) and "effect" (a buff the module puts on), "being" on allies and perceived creatures (undead, construct); 15 since 0.46.1: ground.walls (thin walls between squares); 14 since 0.46.0: a spell's "heals" and "missiles", an ability's "blast" and "effect"; 13 since 0.45.0: a party member's own profile in "mind" ("profile": "party", F-9); 12 since 0.44.0: flank (flanking squares, their danger, its own back: F-10); 11 since 0.41.0: mind.started (how the fight found it, F-3); 10 since 0.35.0: barriers (earth slabs on the map);  9 since 0.33.2: a Strike with a worn or stowed weapon is "sheathed"; 8 since 0.30.1: mind.pronoun */
const ORDER = ["observed", "concealed", "hidden", "undetected", "unnoticed"];
/** The less perceptible of two states. */
export const worse = (a, b) => ORDER[Math.max(ORDER.indexOf(a), ORDER.indexOf(b))];
const better = (a, b) => ORDER[Math.min(ORDER.indexOf(a), ORDER.indexOf(b))];
/** Can a plan name this creature? Undetected means it has to guess a square, which isn't built. */
export const canTarget = state => state === "observed" || state === "concealed" || state === "hidden";
/** The flat check a Strike needs first: concealed DC 5, hidden DC 11. */
export const flatDC = state => state === "concealed" ? 5 : state === "hidden" ? 11 : 0;

const VISION = new Set(["vision", "low-light-vision", "darkvision", "greater-darkvision", "see-invisibility", "truesight"]);
/** A creature's senses as a list, plus hearing. PF2e lists no hearing on NPCs, yet average hearing is imprecise, with no fixed range in the rules. */
export function sensesOf(list = [], { deafened = false } = {}) {
  const out = list.map(s => ({ type: s.type, acuity: s.acuity ?? "imprecise", range: s.range ?? null })).filter(s => !(deafened && s.type === "hearing"));
  if (!deafened && !out.some(s => s.type === "hearing")) out.push({ type: "hearing", acuity: "imprecise", range: null });
  return out;
}
/** The light on a square: the scene's level, by PF2e's thresholds (1/4 and 3/4), raised by any light source covering it. A darkness source covering it wins. */
export function lightAt({ sceneLevel = 1, sources = [] } = {}) {
  if (sources.some(s => s.darkness)) return "dark";
  if (sources.some(s => s.reach === "bright") || sceneLevel >= .75) return "bright";
  return sources.some(s => s.reach === "dim") || sceneLevel > .25 ? "dim" : "dark";
}
/** How far apart Visioner still works a pair out by itself, in feet (`#maxVisibilityDistance`, 8.15.7 and 8.18.5). Beyond it the last answer stays, or "observed" where there was none:
    seen 2026-12-31, two pairs at 115 and 120 ft that told something else each time the hero came back to the same square. */
const VISIONER_FEET = 100;
/** Visioner's own reckoning of a pair (its automatic visibility on, nobody's Hide, Sneak, Seek or hand in it: `plain`), held to the limits the module's reading has (0.87.3).
    Its word stands for light, darkness, invisibility and what a creature can sense. But a creature seen where no line is open either way (`sees`) isn't, nor is one missed
    that is only past an edge (`mid`: no line from middle to middle) and can see this one; one "hidden" by nothing but its noise is known by hearing, so that `earshot`
    judges how far; and one it has never noticed is unnoticed, not "undetected", as Visioner says of everyone behind a wall. */
const held = o => {
  const word = { state: o.stored, by: "visioner", looks: SEEN.includes(o.stored) }, own = perceiveOne({ ...o, avs: false, stored: null });
  if (word.looks) return o.sees ? word : own;
  if (word.state === "unnoticed") return word;
  if (own.looks && !o.mid) return own;
  if (word.state === "undetected") return o.known ? { ...word, by: "memory" } : { ...word, state: "unnoticed", by: "nothing" };
  const unseen = perceiveOne({ ...o, avs: false, stored: null, sees: false });   /* what tells it the square, sight apart */
  return { ...word, by: canTarget(unseen.state) ? unseen.by : "hearing" };
};
/** How one creature perceives another. o: { senses, blinded, dazzled, sees (no wall stops sight), heard (no wall stops sound), light, distance, invisible,
    concealed (an effect on the target), stored (Visioner's state for this pair), avs (Visioner's automatic system is on), known (it has perceived this one before),
    below (0.16.0: the perceiver is burrowed under the ground: earth stands between it and everything, so no sight, hearing or Visioner state reaches it; only
    tremorsense, and only of a creature on the same surface, not one up in the air: Rules ID 2413), aloft (the other creature is off the ground), selfAloft
    (0.55.0: the perceiver is off the ground), plain and mid (0.87.3: see `held`) }. Tremorsense never finds a creature in the air, nor works for one in the air (0.55.0, EB-39). */
const SEEN = ["observed", "concealed"];
export function perceiveOne(o) {
  if (o.below) o = { ...o, avs: false, stored: null, sees: false, heard: false, senses: o.aloft ? [] : (o.senses ?? []).filter(s => s.type === "tremorsense") };
  /* 0.75.0 live test: a wererat blinded as the fight began was still "observed" at everyone in Visioner, and it dodged a blow it couldn't see: blinded, its own senses say */
  if (o.avs && o.plain && o.distance > VISIONER_FEET) o = { ...o, avs: false, stored: null };   /* 0.87.3: a pair it never works out */
  if (o.avs && o.stored && !(o.blinded && SEEN.includes(o.stored))) return o.plain ? held(o) : { state: o.stored, by: "visioner", looks: SEEN.includes(o.stored) };
  const senses = o.senses ?? [], inRange = s => s.range == null || (o.distance ?? 0) <= s.range, has = t => senses.some(s => s.type === t);
  let state = o.known ? "undetected" : "unnoticed", by = o.known ? "memory" : "nothing", looks = false;   /* looks (0.55.0, EBS-15): sight reaches it too */
  const take = (s, why) => { if (better(s, state) !== state) { state = s; by = why; } };
  for (const s of senses) {
    if (VISION.has(s.type)) continue;
    if (s.type === "hearing" && o.heard === false) continue;
    if (s.type === "tremorsense" && (o.aloft || o.selfAloft)) continue;   /* 0.55.0 (EB-39): both have to be on the same surface */
    if (!inRange(s)) continue;
    take(s.acuity === "precise" ? "observed" : s.acuity === "vague" ? "undetected" : "hidden", s.type);
  }
  if (!o.blinded && o.sees && (!o.invisible || has("see-invisibility") || has("truesight"))) {
    const dark = has("darkvision") || has("greater-darkvision") || has("truesight"), low = dark || has("low-light-vision");
    let seen = o.light === "bright" ? "observed" : o.light === "dim" ? (low ? "observed" : "concealed") : dark ? "observed" : null;
    if (seen && o.dazzled && !senses.some(s => !VISION.has(s.type) && s.acuity === "precise" && inRange(s))) seen = worse(seen, "concealed");
    if (seen) { take(seen, "sight"); looks = true; }
  }
  if (o.concealed && (by === "sight")) state = worse(state, "concealed");
  /* A stored Hidden or worse came from Hide, Sneak or Seek, so it counts. A stored Observed says nothing: it's also Visioner's answer when it has no record, and it overrides walls. */
  if (o.stored && o.stored !== "observed" && ORDER.includes(o.stored) && worse(state, o.stored) !== state) { state = o.stored; by = "visioner"; }
  return { state, by, looks: looks && SEEN.includes(state) };   /* review of 0.55.0: a stored Hidden after a Hide isn't seen */
}
/** Actions this turn, the way Workbench counts them. It takes stunned down at the start of the turn and records how much in `reduced`. */
export const actionsFor = ({ quickened = false, slowed = 0, stunned = 0, reduced = 0 } = {}) => Math.max(0, 3 + (quickened ? 1 : 0) - Math.max(slowed, stunned, reduced));

/** A stable short label for each id, kept for the whole fight: memory and plans both rely on it. Returns the new entries only. */
export function assignLabels(existing = {}, ids = [], prefix = "E") {
  const taken = new Set(Object.values(existing)), out = {}; let n = 1;
  for (const id of ids) { if (existing[id] || out[id]) continue; while (taken.has(`${prefix}${n}`)) n++; out[id] = `${prefix}${n}`; taken.add(out[id]); }
  return out;
}

/** PF2e HUD's words for how hurt a creature looks. `data` is its health status setting; an empty one means its default list, marked as it marks them. */
export function healthEntries(data, defaultList = "") {
  if (data?.entries?.length) return { dead: data.dead ?? "", full: data.full ?? "", entries: data.entries };   /* 0.56.0 (EB-27): never undefined words */
  const t = String(defaultList).split(",").map(s => s.trim()), e = t.length - 1; if (e < 1) return { dead: "", full: "", entries: [] };
  const n = 100 / (e - 1), entries = []; for (let i = 1; i < e; i++) entries.push({ label: t[i], marker: Math.max(Math.floor((i - 1) * n), 1) });
  return { dead: t[0], full: t[e], entries };
}
/** How much at risk a creature is by its health word alone (0.85.0): 0 Down, then the list's words from the worst up; one the list doesn't hold comes last. */
export function healthRisk(word, words) {
  if (word === "Down") return 0;
  const i = [...(words?.entries ?? [])].sort((a, b) => a.marker - b.marker).findIndex(e => e.label === word); return i < 0 ? 99 : i + 1;
}
export function healthWord({ value = 0, max = 0, temp = 0 } = {}, words, { dead = true } = {}) {
  if (max <= 0) return null;
  /* at 0 HP but not dead (dying or unconscious): "Down" (Rhea, 2026-11-07), where PF2e HUD's list would say its word for 0 HP ("Dead") */
  const now = Math.min(Math.max(value, 0), max) + temp; if (now === 0) return dead ? words.dead : "Down"; if (now >= max) return words.full;
  const pct = Math.max(Math.min(now / max, 1) * 100, 1);
  /* 0.57.0 (EB-27): a list with only its two ends ("Dead, Unharmed") has no word between them: a hurt creature reads "Hurt", not "???" */
  return [...words.entries].sort((a, b) => b.marker - a.marker).find(e => pct >= e.marker)?.label ?? "Hurt";
}

/** Conditions a monster can see on someone. Being frightened or sickened doesn't show on a token's square. */
export const VISIBLE_CONDITIONS = new Set(["prone", "unconscious", "dying", "grabbed", "restrained", "immobilized", "paralyzed", "petrified", "fleeing", "invisible"]);
export const visibleConditions = slugs => [...new Set(slugs)].filter(s => VISIBLE_CONDITIONS.has(s)).sort();

/** Plain arithmetic in a formula worked out (0.48.0, the 2026-11-25 playtest's F6: an impulse's damage showed "(floor((@actor.level -1)/2)+1)d6"):
    `@actor.level` (and the item's level or rank) becomes the number, then each innermost bracket of numbers alone, with floor, ceil, round, max or min
    in front, becomes its value, so "(floor((5 -1)/2)+1)d6" reads "3d6". Dice and anything not known stay as they are. No eval: a small parser. */
export function workOut(formula, { level = null, rank = null } = {}) {
  let s = String(formula ?? "");
  if (Number.isFinite(rank)) s = s.replace(/@item\.(?:level|rank)\b/g, String(rank));
  if (Number.isFinite(level)) s = s.replace(/@(?:actor|item)\.(?:level|rank)\b/g, String(level));
  const num = /^\s*[-+*/\d.\s,()]*$/;
  for (let n = 0; n < 20; n++) {
    const t = s.replace(/(?:\b(floor|ceil|round|max|min)|(?<![\w.@]))\(([^()]*)\)/g, (all, fn, inner) => {   /* review 7: every bracket a pass, and an unknown function's left whole */
      if (!num.test(inner)) return all;
      const args = inner.split(",").map(arith); if (args.some(v => v == null)) return all;
      const v = fn === "max" ? Math.max(...args) : fn === "min" ? Math.min(...args) : args.length !== 1 ? null : fn ? Math[fn](args[0]) : args[0];
      return v == null || !Number.isFinite(v) ? all : String(Math.round(v * 1000) / 1000);
    });
    if (t === s) break; s = t;
  }
  return s;
}
/** + - * / over numbers with brackets already gone; null if it isn't that. */
function arith(e) {
  const toks = String(e).match(/\d+(?:\.\d+)?|[-+*/]/g); if (!toks || toks.join("") !== String(e).replace(/\s+/g, "")) return null;
  let k = 0; const atom = () => { let sign = 1; while (toks[k] === "-" || toks[k] === "+") { if (toks[k] === "-") sign = -sign; k++; } const v = Number(toks[k++]); return Number.isFinite(v) ? sign * v : NaN; };
  const term = () => { let v = atom(); while (toks[k] === "*" || toks[k] === "/") { const op = toks[k++], w = atom(); v = op === "*" ? v * w : v / w; } return v; };
  let v = term(); while (toks[k] === "+" || toks[k] === "-") { const op = toks[k++], w = term(); v = op === "+" ? v + w : v - w; }
  return k === toks.length && Number.isFinite(v) ? v : null;
}
/** Ability text from PF2e's markup as plain words. Unknown @ links keep their label. `localize` turns @Localize keys into text. level: the creature's,
    for formulas that use it (0.48.0); rank: a spell's (0.67.0). A save keeps "basic" (0.48.0: "DC 22 basic reflex"). */
export function plainText(html, localize = k => k, { level = null, rank = null } = {}) {
  const LINK = String.raw`\[((?:[^\[\]]|\[[^\]]*\])*)\]`;
  let s = String(html ?? "");
  s = s.replace(new RegExp(`@Localize${LINK}`, "g"), (_, k) => localize(k));
  /* 0.67.0: inline rolls ("[[/gmr 1d4 #Recharge]]{1d4 rounds}", "[[/act grapple]]", "[[/r 2d6]]") as their label, their action or their dice; an embedded
     item's own text isn't here to read, so its link goes */
  s = s.replace(/\[\[((?:(?!\[\[).)*?)\]\](?!\])(?:\{([^}]*)\})?/g, (_, roll, label) => { if (label) return label;
    const [, cmd, rest] = /^\/(\w+)\s+([^#]*)/.exec(roll) ?? [, "", roll.split("#")[0]];
    return cmd === "act" ? rest.trim().split(/\s/)[0].replace(/-/g, " ") : workOut(rest.trim(), { level, rank }).replace(/\[([^\]]*)\]/g, (_, types) => ` ${types.replaceAll(",", " ")}`); });
  s = s.replace(new RegExp(`@Embed${LINK}(?:\\{[^}]*\\})?`, "g"), "");
  s = s.replace(new RegExp(`@(\\w+)${LINK}\\{([^}]*)\\}`, "g"), "$3");
  s = s.replace(new RegExp(`@Check${LINK}`, "g"), (_, a) => { const [type, ...rest] = a.split("|"), dc = rest.find(r => r.startsWith("dc:")); return `${dc && /^dc:\d+$/.test(dc) ? `DC ${dc.slice(3)} ` : ""}${rest.includes("basic") || rest.includes("basic:true") ? "basic " : ""}${type.replace(/^type:/, "")}`; });
  /* the formula worked out, its options dropped ("|options:area-damage"), a type that names a choice said so */
  s = s.replace(new RegExp(`@Damage${LINK}`, "g"), (_, a) => workOut(a.split("|")[0], { level, rank }).replace(/\[@[^\]]*\]/g, " (of the chosen type)").replace(/\[([^\]]*)\]/g, (_, types) => ` ${types.replaceAll(",", " ")}`).replace(/@actor\.level/g, "level"));
  s = s.replace(new RegExp(`@Template${LINK}`, "g"), (_, a) => a.split("|").map(p => p.split(":").pop()).join(" "));
  s = s.replace(new RegExp(`@UUID${LINK}`, "g"), (_, a) => a.split(".").pop());
  s = s.replace(/<\/(p|li|h\d|div|section)>|<br\s*\/?>|<hr\s*\/?>/gi, "\n").replace(/<[^>]*>/g, "");
  s = s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, "&");
  return s.split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
}
/** The numbers in a Strike's labels ("Strike +12", "+7 (MAP -5)"), so the penalty is PF2e's, agile included. */
export const strikeMods = labels => labels.map(l => Number(String(l).match(/[+-]\d+/)?.[0] ?? 0));
/** The ground around a square, one string per row. # no footing, D greater difficult, d difficult, c cover worth having, . open. Tokens aren't marked, or an
    unseen one would show as a gap. */
export const GROUND_KEY = "T blocked, by something it could Take Cover behind (a thick trunk), # blocked by anything else (a thin trunk is too thin to Take Cover behind), W deep calm water (a pond or lake: Swim, not Stride), R deep flowing water (a river or creek channel: Swim, with an Athletics check without a swim Speed), D other greater difficult terrain, d difficult, c some cover, . open. First row is [from], y grows downwards.";
/** Added to the key when the ground has walls (0.46.1). */
export const WALLS_KEY = " walls: wall segments no Stride or Step can cross, each [ax, ay, bx, by] in map-square corner units (square [x, y] spans x to x+1 and y to y+1), so a wall can stand between two open squares; \"oneway\" marks a wall that blocks from one side only; \"door\" marks a closed door: no Stride or Step crosses it until an Interact opens it (an \"interact\" step carrying \"door\": [ax, ay, bx, by] within reach, as the plan's last step: the module opens it and asks again). Plan a path around them.";
/** Added to the key for a creature with a burrow Speed (0.16.0): rock it can't burrow through. */
export const ROCK_KEY = " r rock it can't burrow through (it can still walk there, and some of it is difficult: a Stride's check counts it), k the same rock where there is also some cover.";   /* k since 0.47.1 (F7): r hid the cover mark */
export function groundAround(model, [i, j], radius = 10, coverAt = .3, takeCoverAt = null, waterAt = null, rockAt = null) {
  const x0 = Math.max(0, i - radius), y0 = Math.max(0, j - radius), x1 = Math.min(model.cols - 1, i + radius), y1 = Math.min(model.rows - 1, j + radius), rows = [];
  /* takeCoverAt(x, y): a wall or trunk in that square Take Cover can use (Rhea's rule B: thick trunks yes, thin ones no), marked T instead of #;
     waterAt(x, y): "calm" or "flowing" for a deep-water square (W, R), anything else greater difficult stays D */
  for (let y = y0; y <= y1; y++) { let row = ""; for (let x = x0; x <= x1; x++) { const k = model.idx(x, y); row += model.blocked[k] ? (takeCoverAt?.(x, y) ? "T" : "#") : model.costs[k] === 2 ? ({ calm: "W", flowing: "R" }[waterAt?.(x, y)] ?? "D") : rockAt?.(x, y) ? (model.cover[k] >= coverAt ? "k" : "r") : model.costs[k] === 1 ? "d" : model.cover[k] >= coverAt ? "c" : "."; } rows.push(row); }
  const walls = model.wallsIn?.(x0, y0, x1, y1) ?? [];   /* 0.46.1 (F1): thin walls between squares, which the rows can't show */
  return { from: [x0, y0], rows, ...(walls.length ? { walls } : {}), key: (rockAt ? GROUND_KEY + ROCK_KEY : GROUND_KEY) + (walls.length ? WALLS_KEY : "") };
}
/** What a monster gets told. Everything about others goes through here, and only these fields: never a player's HP, AC, saves, level, slots or anything else off
    a sheet, GM secrets, hidden loot or chat. Text in it is data, never instruction. */
export function packetOf({ you, mind = null, band = null, bandNow = null, orders = null, speech = null, command = null, notebook = null, allies = [], others = [], memory = {}, ground = null, round = 0, note = null, done = [], barriers = [], flank = null, together = null, shaken = null, hears = null, traps = null, openings = null, perch = null }) {
  const perceived = [], remembered = [];
  for (const o of others) {
    if (o.state === "observed" || o.state === "concealed") perceived.push({ label: o.label, state: o.state, square: o.square, ...(o.height ? { height: o.height } : {}), ...(o.offGrid ? { offGrid: true } : {}), size: o.size, gear: o.gear ?? [], conditions: o.conditions ?? [], healthWord: o.healthWord ?? null, ...(o.being ? { being: o.being } : {}), ...(o.heldBy?.length ? { heldBy: o.heldBy } : {}), ...(o.heardFear?.length ? { heardFear: o.heardFear } : {}), distance: o.distance, cover: o.cover ?? "none", ...(o.yielded ? { yielded: true } : {}), ...(o.alliesLost ? { alliesLost: true } : {}) });   /* yielded (0.29.0): it has given itself up and stands down, or is a prisoner; alliesLost (0.30.0): at least one of its allies has lost this creature, so it could Point it Out */
    else if (o.state === "hidden") perceived.push({ label: o.label, state: "hidden", square: o.square, ...(o.height ? { height: o.height } : {}), ...(o.pointed ? { pointed: true } : {}), ...(o.down ? { down: true } : {}) });   /* down (0.87.0): it heard them fall */   /* pointed (0.30.0): it has this square from an ally's Point Out, not from its own senses */   /* a hidden creature's space is known, height included */
    else if (o.state === "undetected" && memory[o.id]) remembered.push({ label: o.label, lastSeen: memory[o.id].square, round: memory[o.id].round });
  }
  /* done: what this monster already did this turn, from turn.mjs's doneStep (labels and ids only); note: why it's asked again, in labels */
  /* mind: the monster's behaviour profile in words (minds.mjs `forPacket`), first because it is the same all fight long (0.24.0, schema 2: it replaces you.tactics) */
  /* notebook: what it remembers of this fight (memory.mjs `forPacket`), after `mind` so that block keeps its bytes (0.25.0, schema 3) */
  /* band: its band's nature, leader and plan as its Discipline lets it have them (bands.mjs `bandForPacket`), right after `mind` because both are the
     same bytes all fight long; bandNow: only once its leader has fallen, after the notebook so the unchanging blocks keep their place (0.26.0, schema 4) */
  /* orders: the orders it has heard, who it was told of and, for a leader, whether it may give one (orders.mjs `ordersForPacket`), after `bandNow`:
     it changes during the fight (0.28.0, schema 5) */
  /* speech: whether it may say its one sentence to the party this round and whether it may yield (speech.mjs `speechForPacket`), after `orders`
     (0.29.0, schema 6) */
  /* command: a handler's Command an Animal in force for this turn (command.mjs `commandForPacket`), after `speech` (0.30.0, schema 7) */
  /* flank: flanking as this monster can work it out (flank.mjs `flankView`), after what it perceives: it is built from that (0.44.0, schema 12) */
  /* together: who of its side is on which foe, who still acts this round (together.mjs `togetherView`), after `flank` (0.80.0, schema 28) */
  /* shaken: what has just shaken it, and what steadies it (fear.mjs `shakenView`), after `together` (0.85.0, schema 31) */
  /* hears: the noise of a fight it perceives no foe of (hear.mjs `hearsView`), after `shaken` (0.87.0, schema 34) */
  /* traps: the traps its own side has laid (traps.mjs `trapsView`), after `hears` (0.87.0, schema 36) */
  /* openings: where a shooter with nobody in sight has a clear shot one move away (openings.mjs), after `traps` (0.87.3, schema 37) */
  /* perch: for a shooter who sees somebody, squares with a better shot and squares to run back to (perch.mjs), after `openings` (0.88.0, schema 39) */
  return { schema: PACKET_SCHEMA, ...(mind ? { mind } : {}), ...(band ? { band } : {}), ...(notebook ? { notebook } : {}), ...(bandNow ? { bandNow } : {}), ...(orders ? { orders } : {}), ...(speech ? { speech } : {}), ...(command ? { command } : {}), you, allies, perceived, memory: remembered, ...(flank ? { flank } : {}), ...(together ? { together } : {}), ...(shaken ? { shaken } : {}), ...(hears ? { hears } : {}), ...(traps?.length ? { traps } : {}), ...(openings?.length ? { openings } : {}), ...(perch ? { perch } : {}), ground, round, note, done, ...(barriers?.length ? { barriers } : {}) };
}
/** What a monster knows of its own body (0.75.0), for `you`: weak, resist, immune (as its sheet words them), senses other than plain sight, and the few
    traits that change how it fights. Each only when it has any. a: the actor. */
const TELLING = ["mindless", "swarm", "troop", "ooze", "incorporeal", "aquatic", "amphibious"];
export function selfFacts(a) {
  const out = {}, words = l => (l ?? []).map(x => String(x.label || [x.type, x.value].filter(v => v != null).join(" ")).toLowerCase().replace(/-/g, " ").trim()).filter(Boolean), at = a?.attributes ?? a?.system?.attributes ?? {};
  for (const [k, l] of [["weak", at.weaknesses], ["resist", at.resistances], ["immune", at.immunities]]) { const w = words(l); if (w.length) out[k] = w; }
  const senses = [...(a?.system?.perception?.senses ?? [])].filter(s => s?.type).map(s => `${String(s.type).replace(/-/g, " ")}${Number.isFinite(s.range) && s.range > 0 ? ` ${s.range}` : ""}${s.acuity && s.acuity !== "precise" ? ` (${s.acuity})` : ""}`);
  if (senses.length) out.senses = senses;
  const has = [...(a?.traits ?? a?.system?.traits?.value ?? [])], traits = TELLING.filter(t => has.includes(t)); if (traits.length) out.traits = traits;
  return out;
}
/** Who it can name in a plan: label to token id. */
export const labelsOf = others => Object.fromEntries(others.filter(o => canTarget(o.state)).map(o => [o.label, o.id]));
/** What to keep for next time: a hidden creature's square is known too. Returns only what changed. */
export function remember(memory = {}, others = [], round = 0) {
  const out = {}; for (const o of others) { if (!canTarget(o.state)) continue; const m = memory[o.id]; if (!m || m.round !== round || m.square?.[0] !== o.square[0] || m.square?.[1] !== o.square[1]) out[o.id] = { square: o.square, round }; }
  return out;
}
/** What a monster perceives, for the GM's window, who may see real names: how well only where it doesn't plainly see them, then whom it remembers. */
export function seesWords(packet, nameOf) {
  if (!packet) return ""; const name = l => nameOf(l) ?? l;
  const known = packet.perceived.map(p => p.state === "observed" ? name(p.label) : `${name(p.label)} (${p.state})`), old = packet.memory.map(m => `${name(m.label)} in round ${m.round}`);
  return `${known.length ? known.join(", ") : "Nobody"}${old.length ? ` \u00b7 last knew of ${old.join(", ")}` : ""}`;
}
