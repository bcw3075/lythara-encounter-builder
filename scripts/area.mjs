/* Spell areas (Rhea, 2026-11-07): the module places PF2e's own area for a monster's spell, works out who it catches, and refuses one that would catch an
   ally unless the plan says it means to. Pure: no Foundry globals. Squares are [x, y] map squares from the top-left; points are in squares too, so a
   corner of square [x, y] is the point [x, y] and its centre [x + 0.5, y + 0.5]. fight.mjs turns these into PF2e's Region shapes and asks Foundry which
   squares a shape covers (a square counts when its centre is inside, which is what the highlighted squares show everyone).
   Rules: Area (https://2e.aonprd.com/Rules.aspx?ID=2384). A burst starts at a corner of a square within range; a cone starts at the caster's space and
   widens to a quarter circle (orthogonal: its first square shares an edge with the space; diagonal: it touches a corner), never over the caster's own space;
   a line goes straight out from the caster, 5 ft wide; an emanation reaches out from every side of the caster's space, and the creature at its centre
   chooses whether it is affected (here: not). A creature is in an area if even one square of its space is. */
import { distanceBetween } from "./move.mjs";
import { areaSpares, burstRange, readable, savesLater } from "./wording.mjs";

/** Area kinds the module can place. A cylinder is placed as a burst (PF2e does the same); cubes, squares, rings and walls stay with the GM. */
export const PLACEABLE = ["burst", "cylinder", "cone", "line", "emanation"];
export const placeable = area => !!area && (isSpace(area) || PLACEABLE.includes(area.type) && Number(area.size) > 0);
/** 0.78.0: a swarm's damaging action ("each enemy in the swarm's space"): its area is the space it stands in. Nothing is aimed and nothing goes on the map. */
export const isSpace = area => area?.type === "space";
/** An area in words: "a 15-foot cone", or a swarm's own space. */
export const areaName = area => isSpace(area) ? "{their} own space" : `a ${area.size}-foot ${area.type}`;
/** How a plan aims each kind, in words the thinker reads. */
export const AIM_WORDS = {
  burst: `"at": [x, y], the grid corner it bursts from (the top-left corner of square [x, y]); it must be within the spell's range`,
  cone: `"toward": [x, y], a square it points at; it starts from the monster's own space and turns in 45° steps`,
  line: `"toward": [x, y], a square it points at; it starts from the monster's own space`,
  emanation: "nothing: it spreads from every side of the monster's own space, and the monster itself isn't affected",
  space: "nothing: it hurts those whose space the monster is in, so its move must have ended in a foe's space"
};
/** Does this text (made readable, with its marks) hurt everyone in the creature's own space, with its damage in the same sentence? A change of shape that
    only says what the new shape can do (a nosferatu's) isn't that action. */
const inItsSpace = text => !/\btransforms? into\b|\bcan take an action\b|\b\d+[- ](?:foot|feet|ft)\.?[- ](?:[\w-]+ )?(?:cone|line|radius|burst|emanation|cube)\b|\b(?:room|cloud|storm|trap)['’]s (?:area|space)\b/i.test(text) && text.split(/(?<=[.!?])\s+|\n+/).some(s => /⟨damage⟩/.test(s) && /\b(?:each|every|all|any) (?:of its |other )?(?:enem(?:y|ies)|foes?|creatures?)\b[^.⟨]{0,20}?\b(?:in|within|inside|sharing) (?:(?:its|their|her|his)(?: own)? (?:space|area)|(?:the |a )?(?:[\w-]+ ){0,3}?[\w-]+['’]s? (?:space|area)|the (?:same space|swarm))\b/i.test(s) && !/\badjacent\b/i.test(s));
/** An ability's own area, read from its text (0.48.0: breath weapons and kineticist impulses were single-target cards). PF2e writes it as links:
    `@Template[burst|distance:20]` (or `type:burst`), the save as `@Check[reflex|dc:22|basic]` (an impulse: `against:kineticist`), the damage as
    `@Damage[...]`, and a burst's range in words ("to a range of 180 feet"). One placeable template and one save, or null: two templates (Tidal Hands'
    two cones, Shard Strike's shards or spines) are a choice for the GM, and a path (Flying Flame) is no template. damageAt: which `@Damage` link is the
    area's; damages: how many there are; byActions (0.67.0): the link for 1, 2 and 3 actions, for a troop's attack; shrunk: a
    troop's volley when it is down to 2 segments; spares (0.67.0): whom it leaves
    alone ("each enemy", "living creatures", "non-fey creatures"). The wordings are read in wording.mjs. */
export function abilityArea(html) {
  const s = String(html ?? "");
  const temps = [...s.matchAll(/@Template\[([^\]]*)\]/g)].map(m => { const kv = {}; for (const p of m[1].split("|")) { const [k, v] = p.includes(":") ? p.split(":") : ["type", p]; kv[k.trim()] = String(v ?? "").trim(); } return { type: kv.type, size: Number(kv.distance) }; });
  const text = readable(s, { marks: true });
  /* 0.67.0: a troop's volley names a second, smaller area for when it is down to 2 segments ("this area decreases to a 5-foot burst") */
  const shrinks = temps.length === 2 && temps[0].type === temps[1].type && /\breduced to [^.⟨]*\b(?:decreases?|(?:is|are) reduced) to (?:an? )?⟨area⟩/i.test(text) && placeable(temps[1]);
  /* and its attack at "each enemy adjacent" or "within 10 feet" has no area link at all: it reaches out from every side of the troop */
  const close = !temps.length && /\bnumber of actions\b/i.test(text) ? /\beach enemy (?:adjacent|within (\d+) (?:feet|ft))/i.exec(text) : null;
  if (close) temps.push({ type: "emanation", size: Number(close[1] ?? 5) });
  /* 0.78.0: a swarm's damaging action has no area link either: "each enemy in the swarm's space takes ..." */
  if (!temps.length && !close && inItsSpace(text)) temps.push({ type: "space", size: 0 });
  if (!(temps.length === 1 || shrinks) || !placeable(temps[0])) return null;
  const checks = [...s.matchAll(/@Check\[([^\]]*)\]/g)].map(m => m[1].split("|").map(x => x.trim())).map(p => [p[0].replace(/^type:/, ""), ...p.slice(1)]).filter(p => ["reflex", "fortitude", "will"].includes(p[0]));
  if (checks.length !== 1 || (isSpace(temps[0]) && !basicOf(checks[0]))) return null;
  const c = checks[0], dc = c.find(x => /^dc:\d+$/.test(x));
  const LINK = String.raw`\[((?:[^\[\]]|\[[^\]]*\])*)\]`, dmg = [...s.matchAll(new RegExp(`@Damage${LINK}`, "g"))].map(m => m[1]);
  /* 0.67.0: several areas at once ("3 non-overlapping bursts", "four columns") are the GM's to place: one of them would be a fraction of the ability */
  if (/⟨area⟩s\b|\b(?:two|three|four|five|\d+|a number of) (?:[\w-]+ ){0,2}⟨area⟩|\bany (?:two|three|four) points\b/i.test(text)) return null;
  /* which damage link is the area's: never one that heals or that the creature takes itself; the one marked "area-damage" when only some are; of
     several, the one nearest the save ("deals 60 to the wall ... also 5d6 to creatures within 30 feet, DC 22 basic Reflex") */
  const order = [...text.matchAll(/⟨(check|damage)⟩/g)].map(m => m[1]), saveAt = order.indexOf("check"), place = order.map((k, n) => k === "damage" ? n : -1).filter(n => n >= 0);
  const harms = dmg.map((d, k) => /healing/.test(d) ? -1 : k).filter(k => k >= 0), marked = harms.filter(k => /area-damage/.test(dmg[k])), from = marked.length ? marked : harms;
  const near = from.length > 1 && (c.includes("basic") || c.includes("basic:true")) ? [...from].sort((a, b) => Math.abs(place[a] - saveAt) - Math.abs(place[b] - saveAt) || a - b)[0] : from[0] ?? 0;
  /* a troop's attack: "The damage depends on the number of actions. 1 ⟨damage⟩ 2 ⟨damage⟩ 3 ⟨damage⟩" */
  const rows = []; if (/\b(?:number of actions|1 to 3|one-action version)\b/i.test(text)) for (const m of text.matchAll(/(?:^|[\s.])([1-3])\s+(?:Damage\s+)?⟨damage⟩/g)) if (Number(m[1]) === rows.length + 1) rows.push((text.slice(0, m.index + m[0].length).match(/⟨damage⟩/g) ?? []).length - 1);
  const byActions = rows.length > 1 ? rows : null;
  if (isSpace(temps[0]) && (!harms.length || /persistent|bleed/.test(dmg[near] ?? ""))) return null;
  const range = burstRange(s), spares = areaSpares(s), later = savesLater(s);
  return { area: { type: temps[0].type === "cylinder" ? "burst" : temps[0].type, size: temps[0].size }, save: { stat: c[0], basic: c.includes("basic") || c.includes("basic:true") }, ...(dc ? { dc: Number(dc.slice(3)) } : {}),
    ...(shrinks ? { shrunk: { type: temps[0].type === "cylinder" ? "burst" : temps[0].type, size: temps[1].size } } : {}), damaging: harms.length > 0, damages: dmg.length, damageAt: byActions ? byActions[0] : near, ...(byActions ? { byActions } : {}), ...(range ? { range } : {}), ...(spares ? { spares } : {}), ...(later ? { later } : {}), ...(harms.length && /persistent/.test(dmg[near] ?? "") ? { lasting: true } : {}) };
}
const basicOf = c => c.includes("basic") || c.includes("basic:true");
/** A power aimed at one creature that asks it one save (0.73.0: Terrifying Croak, Worry, Shock Mind), read from its text; null for anything the module
    can't run for real: an area, more than one check, a disease or poison's stages, a power that makes its user Strike or move, or one at several creatures.
    needs: "held" when it only asks that its user holds the target; "other" for any other requirement (the GM's to judge, unless `asks`: only its
    Requirements line stands in the way, and needs.mjs may have read all of that, 0.75.0). range: feet, when its text says; reach: a touch, or an adjacent creature.
    damageAt: which `@Damage` link is the one its save halves, the others being a result's own; damages: how many the text rolls before its results;
    lasting: that link holds persistent damage; many: its text lets it take every creature held at once (Constrict). */
export function savePower(html) {
  const s = String(html ?? ""), LINK = String.raw`\[((?:[^\[\]]|\[[^\]]*\])*)\]`;
  const checks = [...s.matchAll(/@Check\[([^\]]*)\]/g)].map(m => m[1].split("|").map(x => x.trim())).map(p => [p[0].replace(/^type:/, ""), ...p.slice(1)]);
  if (checks.length !== 1 || !["reflex", "fortitude", "will"].includes(checks[0][0]) || checks[0].some(x => /^defense:/.test(x)) || /@Template\[/.test(s) || /options:[^|\]]*\barea-(?:effect|damage)\b/.test(s) || savesLater(s)) return null;   /* a breath with no area link (Void Breath) is still an area */
  const text = readable(s, { marks: true }), needsText = /\bRequirements?\b:?\s*([^\n]*)/i.exec(text)?.[1] ?? "", body = text.replace(/\b(?:Requirements?|Trigger|Frequency)\b:?\s*[^\n]*/gi, " ");
  const lead = body.slice(0, body.indexOf("⟨check⟩"));   /* what comes before its save: a trap that waits, an arrow yet to hit, a creature that is willing: not now, not this one */
  if (/\bnext time\b|\bwhenever\b|\bwilling\b|\bany (?:[\w-]+ ){0,4}creature\b|\bIf (?:[\w'-]+ ){1,5}hits?\b|\bAfter th(?:at|is)\b|\bcast(?:s|ing)?\b|\b(?:each|every|all|any) [\w⟩⟨ -]{0,30}?creatures?\b|\bcreatures along\b|\bhit by\b|\bas an? (?:\w+ ){0,3}Strike\b/i.test(lead) || /\bTrigger\b/.test(text)) return null;
  if (!/\b(?:creatures?|targets?|enem(?:y|ies)|foes?|humanoid|animal|opponent|victim)\b/i.test(body) || (!basicOf(checks[0]) && !/\b(?:success|succeeds?|fails?|failure)\b/i.test(body))) return null;
  if (/\bStage 1\b|\bSaving Throws? ⟨check⟩/.test(text) || /\b(?:makes?|attempts?) (?:a|an|one|two|three|up to \w+) (?:[\w',-]+ ){0,5}Strikes?\b|\bStrikes?\b[^.\n]{0,40}\b(?:the |a |one )(?:target|creature)\b|\b(?:Strides?|Flies|Fly|Leaps?|Burrows?|Swims?|Climbs?|Steps?)(?:[,.]| (?:up to|twice|and|then|toward|to)\b)|\bmoves? up to\b/.test(body)) return null;
  if (/\b(?:each|every|all) (?:of )?(?:the |its |other |non-?\w+ |living |enemy )*(?:creatures?|enem(?:y|ies)|foes?|targets?)\b|\bcreatures (?:within|adjacent|in|inside|that)\b|\bup to (?:two|three|four|five|six|\d+) (?:\w+ )?(?:creatures|targets|enemies)\b|\bany number\b(?! of creatures grabbed)/i.test(body)) return null;
  const c = checks[0], basic = basicOf(c), dc = c.find(x => /^dc:\d+$/.test(x));
  const dmg = [...s.matchAll(new RegExp(`@Damage${LINK}`, "g"))].map(m => m[1]), order = [...text.matchAll(/⟨(check|damage)⟩/g)].map(m => m[1]), saveAt = order.indexOf("check"), place = order.map((k, n) => k === "damage" ? n : -1).filter(n => n >= 0);
  const results = text.search(/(?:^|\n)\s*(?:Critical Success|Success|Failure|Critical Failure)\b/), before = results < 0 ? dmg.length : (text.slice(0, results).match(/⟨damage⟩/g) ?? []).length;
  const harms = dmg.map((d, k) => k >= before || /healing/.test(d) ? -1 : k).filter(k => k >= 0), at = [...harms].sort((a, b) => Math.abs(place[a] - saveAt) - Math.abs(place[b] - saveAt) || a - b)[0] ?? 0;
  if (basic && !harms.length) return null;
  const range = /\b(?:creature|target|enemy|foe|humanoid|animal|one)\b[^.\n]{0,60}?\bwithin (\d+) (?:feet|ft)\b|\bwithin (\d+) (?:feet|ft)\b[^.\n]{0,40}?\b(?:creature|target|enemy|foe)\b/i.exec(body), near = !range && /\badjacent (?:creature|target|enemy|foe)\b|\btouch(?:es|ing)\b/i.test(lead);
  const holds = /\bcreatures? (?:(?:it has |they have |that's )?(?:grabbed|restrained)(?: or restrained)? by (?:it|them)|(?:it has|they have|it's|they're) (?:grabbed|restrained|holding)(?: or restrained)?)\b/i.test(body);
  /* a target its text picks by what already holds of it ("a creature Dazzled by their aura"), or a reach it doesn't say: the GM's to judge */
  const picky = !holds && (/\bcreature (?:(?:that's|that is|who is|already|affected by|under|taking)\b|[A-Z][a-z]+ by\b)|\bonly (?:after|if|when)\b|\b(?:sleeping|unconscious|dying|unwilling|prone) (?:creature|target|humanoid|enemy|foe)\b|\bcreature (?:that|who) can see (?:its|their) own\b|\bwithin (?:its|their|the)\b[^.\n]*\b(?:aura|cloud|mist)\b|\bif the (?:creature|target) (?:was|is) already\b/.test(lead) || (!range && !near && !/\bcan see\b/i.test(lead)));
  const needs = !needsText.trim() ? holds ? "held" : picky ? "other" : null : /^[^.\n]*\b(?:grabbed|restrained|grabbing|restraining)\b[^.\n]*\.?\s*$/i.test(needsText) && !/\b(?:last|previous|most recent) action\b|\bor (?!restrain|grab)|\band (?!restrain|grab)/i.test(needsText) ? "held" : "other";
  return { ...(needs === "other" && needsText.trim() && !picky ? { asks: true } : {}), save: { stat: c[0], basic }, ...(dc ? { dc: Number(dc.slice(3)) } : {}), damaging: harms.length > 0, damages: harms.length, damageAt: at, needs, ...(/\bany number of creatures\b/i.test(body) ? { many: true } : {}), ...(range ? { range: Number(range[1] ?? range[2]) } : near ? { reach: true } : {}), ...(harms.length && /persistent/.test(dmg[at]) ? { lasting: true } : {}) };
}
/** A power that is one skill check against a DC of up to a few enemies, with a linked effect for its success and one for its critical success (0.79.1:
    Goblin Song); null for anything else, which stays a card. immune: a critical failure makes that enemy immune to it for a while; its other results do nothing. */
export function contestOf(html) {
  const s = String(html ?? ""), checks = [...s.matchAll(/@Check\[([^\]]*)\]/g)].map(m => m[1].split("|").map(x => x.trim()));
  if (checks.length !== 1 || /@Damage\[/.test(s)) return null;
  const c = checks[0], check = c[0].replace(/^type:/, ""), key = k => c.find(x => x.startsWith(`${k}:`))?.slice(k.length + 1) ?? null, against = key("against"), traits = (key("traits") ?? "").split(",").map(x => x.trim()).filter(Boolean);
  if (["reflex", "fortitude", "will", "flat", "perception"].includes(check) || !["will", "reflex", "fortitude", "perception"].includes(against) || traits.includes("attack")) return null;   /* an attack takes the multiple attack penalty: not read here */
  if ([...s.matchAll(/<strong>([\s\S]*?)<\/strong>/gi)].some(m => !/^\s*(?:Critical Success|Success|Critical Failure)\s*$/i.test(m[1]))) return null;   /* Special, Failure and any other part */
  const parts = s.split(/<strong>\s*(Critical Success|Success|Failure|Critical Failure)\s*<\/strong>/i), by = {}; for (let n = 1; n < parts.length; n += 2) by[parts[n].toLowerCase()] = parts[n + 1];
  const fx = t => { const m = [...String(t ?? "").matchAll(/@UUID\[(Compendium\.pf2e\.[\w-]*effects\.Item\.[^\]]+)\](?:\{([^}]*)\})?/g)]; return m.length === 1 && !/conditionitems/.test(t) ? { uuid: m[0][1], name: m[0][2] ?? m[0][1].split(".Item.")[1] } : null; };
  /* a result says a bonus or penalty and how long, or "as critical success", and nothing more: the effect holds all of that */
  const result = t => plainOf(String(t ?? "").replace(/@UUID\[[^\]]*\](?:\{[^}]*\})?/g, ""));
  const only = t => { const says = result(t).split(/\.(?:\s|$)/).map(x => x.trim()).filter(Boolean); return says.length === 1 && /\b(?:status|circumstance) (?:penalty|bonus)\b|^(?:as|the same as) (?:a )?critical success\b/i.test(says[0]) && !/\b(?:and|then) (?:is|are|falls?|drops?|takes? \d|can't|cannot|must|moves?|becomes?|loses?)\b/i.test(says[0]); };
  const crit = only(by["critical success"]) ? fx(by["critical success"]) : null, hit = only(by.success) ? fx(by.success) : null; if (!crit || !hit || /@UUID\[/.test(parts[0])) return null;
  const missed = by["critical failure"] ? plainOf(by["critical failure"]) : "", immune = /^the (?:target|creature|enemy) is temporarily immune\b[^.]*\.?$/i.test(missed); if (missed && !immune) return null;
  const lead = plainOf(parts[0]), n = /\bup to (two|three|four|five|six|\d+) (?:enemies|foes|creatures|targets)\b/i.exec(lead), who = "(?:one|an|a|a single) (?:enemy|foe|creature|target)", one = new RegExp(`\\bDC of ${who}\\b|\\bagainst ${who}'s\\b`, "i").test(lead); if ((!n && !one) || /\b(?:all|each|every)\b/i.test(lead)) return null;
  const t = /@Template\[(?:type:)?emanation\|distance:(\d+)[^\]]*\]/.exec(parts[0]), r = t ?? /\bwithin (\d+) (?:feet|ft)\b/i.exec(lead); if (!r || (!t && /@Template\[/.test(s))) return null;
  /* Only the effect and its time go to chat, never the check, the link label or an unrecognised sentence. */
  const duration = line => /\bfor (?:only )?((?:\d+|one|two|three|four|five|six|ten) (?:round|minute|hour|day)s?)\b/i.exec(line)?.[1];
  const full = result(by["critical success"]), short = result(by.success);
  const summary = line => {
    const base = /^(?:as|the same as) (?:a )?critical success\b/i.test(line) ? full : line;
    const m = /([+–−-]?\d+) ((?:status|circumstance) (penalty|bonus))\b/i.exec(base);
    if (!m) return "effect applies";
    const value = (m[3].toLowerCase() === "penalty" ? "-" : "+") + Math.abs(Number(m[1].replace(/[–−]/g, "-")));
    const stats = /\bto (?:their )?([A-Za-z ]+?) for\b/.exec(base)?.[1].replace(/ (?:checks?|saves?|saving throws?)\b/gi, "");
    const what = stats && /^(?:[A-Z][a-z]+|AC)(?: and (?:[A-Z][a-z]+|AC))*$/.test(stats) && !/\b(?:rolls?|modifiers?)\b/i.test(stats) ? `to ${stats}` : m[2];
    const time = duration(line) ?? duration(base);   /* "As critical success" gives no time of its own (0.87.0) */
    return `${value} ${what}${time ? ` for ${time}` : ""}`;
  };
  const time = duration(missed), outcomes = { 3: summary(full), 2: summary(short), 1: "no effect", 0: immune ? time ? `immune for ${time}` : "immune" : "no effect" };
  return { check, against, count: n ? { two: 2, three: 3, four: 4, five: 5, six: 6 }[n[1].toLowerCase()] ?? Number(n[1]) : 1, range: Number(r[1]), effects: { 3: crit, 2: hit }, immune, traits, outcomes };
}
const plainOf = h => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/@\w+\[[^\]]*\](?:\{([^}]*)\})?/g, "$1").replace(/\s+/g, " ").trim();
export const aimWords = type => AIM_WORDS[type === "cylinder" ? "burst" : type] ?? null;
const DEG = 180 / Math.PI;
const snap = (deg, step) => { const v = Math.round(deg / step) * step; return ((v + 540) % 360) - 180; };
const isPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

/** Where an area goes, from the plan step. me: { square, size } (size in squares); target: { square, size } of the creature a step named, when it gave
    no "at" or "toward" (an older plan, or one that just names who to catch). Returns { ok, aim } or { ok: false, reason } with the reason in words.
    aim: { type, size (feet), origin: [x, y] point, rotation (degrees, 0 = east, 90 = south), corner (a burst's grid corner), toward } */
export function aimArea(area, step = {}, me, target = null) {
  if (!placeable(area)) return { ok: false, reason: `its ${area?.size ?? "?"}-foot ${area?.type ?? "area"} isn't one the module can place.` };
  const type = area.type === "cylinder" ? "burst" : area.type, size = Number(area.size), n = me?.size ?? 1;
  if (!isPoint(me?.square)) return { ok: false, reason: "I can't tell where it stands." };
  const centre = [me.square[0] + n / 2, me.square[1] + n / 2];
  if (type === "space") {
    if (step.at || step.toward) return { ok: false, reason: `it works on those in the monster's own space: leave out "at" and "toward".` };
    return { ok: true, aim: { type, size: 0, origin: centre, rotation: 0, from: centre } };
  }
  if (type === "emanation") {
    if (step.at || step.toward) return { ok: false, reason: `a ${size}-foot emanation spreads from the monster itself: leave out "at" and "toward".` };
    return { ok: true, aim: { type, size, origin: centre, rotation: 0, from: centre } };
  }
  if (type === "burst") {
    if (step.toward) return { ok: false, reason: `a burst is placed with "at" (a grid corner), not "toward".` };
    let corner = step.at ? [...step.at] : null;
    if (!corner && target?.square) {   /* aimed at a creature: the corner of its space nearest the caster */
      const t = target.square, m = target.size ?? 1, cs = [[t[0], t[1]], [t[0] + m, t[1]], [t[0], t[1] + m], [t[0] + m, t[1] + m]];
      corner = cs.sort((a, b) => Math.hypot(a[0] - centre[0], a[1] - centre[1]) - Math.hypot(b[0] - centre[0], b[1] - centre[1]))[0];
    }
    if (!corner) return { ok: false, reason: `a burst needs ${AIM_WORDS.burst}.` };
    if (!corner.every(Number.isInteger)) return { ok: false, reason: `"at" is a grid corner, two whole numbers.` };
    /* line of effect is traced from the corner moved a hair toward the caster, so a corner on a wall belongs to the caster's side of it */
    const d = Math.hypot(centre[0] - corner[0], centre[1] - corner[1]) || 1, from = [corner[0] + (centre[0] - corner[0]) / d * 1e-3, corner[1] + (centre[1] - corner[1]) / d * 1e-3];
    return { ok: true, aim: { type, size, origin: corner, rotation: 0, corner, from, centre } };
  }
  /* cone or line: a direction from the monster's centre toward a square */
  if (step.at) return { ok: false, reason: `a ${type} is aimed with "toward" (a square), not "at".` };
  const sq = step.toward ? [...step.toward] : target?.square ? [...target.square] : null, ts = step.toward ? 1 : target?.size ?? 1;
  if (!sq) return { ok: false, reason: `a ${type} needs ${AIM_WORDS[type]}.` };
  const aimAt = [sq[0] + ts / 2, sq[1] + ts / 2], dx = aimAt[0] - centre[0], dy = aimAt[1] - centre[1];
  if (sq[0] >= me.square[0] && sq[0] < me.square[0] + n && sq[1] >= me.square[1] && sq[1] < me.square[1] + n) return { ok: false, reason: `"toward" is inside the monster's own space; point it at a square outside it.` };
  /* PF2e's own placement turns a cone in 45° steps and a line in 5° steps */
  const rotation = snap(Math.atan2(dy, dx) * DEG, type === "cone" ? 45 : 5), rad = rotation / DEG, c = Math.cos(rad), s = Math.sin(rad);
  let origin;
  if (type === "cone") {   /* orthogonal: the middle of the edge it faces; diagonal: the corner it faces */
    const ox = Math.abs(c) < 1e-9 ? 0 : Math.sign(c), oy = Math.abs(s) < 1e-9 ? 0 : Math.sign(s);
    origin = [centre[0] + ox * n / 2, centre[1] + oy * n / 2];
  } else {   /* a line leaves its space where a ray from its centre does */
    const t = (n / 2) / Math.max(Math.abs(c), Math.abs(s));
    origin = [centre[0] + c * t, centre[1] + s * t];
  }
  /* a cone or line starts at the caster's edge, often on a wall along a grid line: line of effect is traced from the caster's centre, so a wall it stands against stops it */
  return { ok: true, aim: { type, size, origin: origin.map(v => Math.round(v * 1e6) / 1e6), rotation, toward: sq, from: centre } };
}
/** PF2e's Region shape for an aim, in squares (fight.mjs scales it to pixels). As PF2e's own shapeDataFromEffectArea (8.7.0): a burst is a circle, a cone
    a 90° cone, a line one square wide, an emanation one round the caster's token. me: { square, size } for an emanation's base. */
export function shapeOf(aim, me) {
  const r = aim.size / 5;
  if (aim.type === "burst") return { type: "circle", radius: r, x: aim.origin[0], y: aim.origin[1] };
  if (aim.type === "cone") return { type: "cone", angle: 90, radius: r, x: aim.origin[0], y: aim.origin[1], rotation: aim.rotation };
  if (aim.type === "line") return { type: "line", length: r, width: 1, x: aim.origin[0], y: aim.origin[1], rotation: aim.rotation };
  return { type: "emanation", radius: r, x: aim.origin[0], y: aim.origin[1], base: { type: "token", x: me.square[0], y: me.square[1], width: me.size ?? 1, height: me.size ?? 1 } };
}
/** Those standing in the space of the creature at `me` ({ square, size, elev, top }), as ids: a shared square, at a height they share too. */
export function sharing(me, creatures = [], selfId = null) {
  const over = (a, n, b, m) => a < b + m && b < a + n, bottom = Number(me.elev) || 0, top = Number(me.top ?? bottom), n = me.size ?? 1;
  const inside = c => c.points ? c.points.some(p => p[0] > me.square[0] && p[0] < me.square[0] + n && p[1] > me.square[1] && p[1] < me.square[1] + n) : over(me.square[0], n, c.square[0], c.size ?? 1) && over(me.square[1], n, c.square[1], c.size ?? 1);
  return creatures.filter(c => { const low = Number(c.elev) || 0, high = Number(c.top ?? low); return c.id !== selfId && inside(c) && (low === bottom || (low < top && bottom < high)); }).map(c => c.id);
}
/** The squares worth testing for a shape: a box round its origin, big enough for any of these shapes. */
export function squaresNear(aim, me) {
  const r = Math.ceil(aim.size / 5) + (aim.type === "emanation" ? Math.ceil((me?.size ?? 1) / 2) + 1 : 1), out = [];
  for (let x = Math.floor(aim.origin[0]) - r; x <= Math.ceil(aim.origin[0]) + r; x++) for (let y = Math.floor(aim.origin[1]) - r; y <= Math.ceil(aim.origin[1]) + r; y++) if (x >= 0 && y >= 0) out.push([x, y]);
  return out;
}
/** Where a troop's other tokens go when it moves (0.67.1): each as far and the same way as the one that moved (`by`); one with no room there takes
    the nearest free place that shares an edge with one of its tokens already placed; none: left out of the answer, and nothing is put where it stays.
    parts: [{ id, size, at: where it began, now: where it stands (at) }]; fits(x, y, n): the map's own word. Pure; a Map of id to [x, y]. */
export function formUp({ lead, size = 1, parts = [], by = [0, 0], fits }) {
  for (const stays = new Set(); ;) {   /* one that finds no place keeps its square, so the others are placed again around it */
    const placed = [{ at: lead, size }, ...parts.filter(t => stays.has(t.id)).map(t => ({ at: t.now ?? t.at, size: t.size }))], out = new Map(), late = [];
    const clear = (x, y, n) => placed.every(p => x + n <= p.at[0] || p.at[0] + p.size <= x || y + n <= p.at[1] || p.at[1] + p.size <= y);
    const over = (a, n, b, m) => Math.min(a + n, b + m) > Math.max(a, b);
    const touches = (x, y, n) => placed.some(p => ((x + n === p.at[0] || p.at[0] + p.size === x) && over(y, n, p.at[1], p.size)) || ((y + n === p.at[1] || p.at[1] + p.size === y) && over(x, n, p.at[0], p.size)));
    const put = (t, x, y) => { placed.push({ at: [x, y], size: t.size }); out.set(t.id, [x, y]); };
    for (const t of parts) { if (stays.has(t.id)) continue; const x = t.at[0] + by[0], y = t.at[1] + by[1]; if (fits(x, y, t.size) && clear(x, y, t.size)) put(t, x, y); else late.push(t); }
    const before = stays.size;
    for (const t of late) { const far = ([x, y]) => Math.hypot(x - t.at[0] - by[0], y - t.at[1] - by[1]), cands = [];
      for (const p of placed) for (let x = p.at[0] - t.size; x <= p.at[0] + p.size; x++) for (let y = p.at[1] - t.size; y <= p.at[1] + p.size; y++) if (touches(x, y, t.size) && clear(x, y, t.size) && fits(x, y, t.size)) cands.push([x, y]);
      cands.sort((a, b) => far(a) - far(b)); if (cands[0]) put(t, ...cands[0]); else stays.add(t.id); }
    if (stays.size === before) return out;
  }
}
/** The squares a creature occupies. */
export const squaresOf = (square, size = 1) => { const out = []; for (let i = 0; i < size; i++) for (let j = 0; j < size; j++) out.push([square[0] + i, square[1] + j]); return out; };

/** Whether segment a-b crosses any wall segment [[x1, y1], [x2, y2]]. Touching at the very start (an area starting at a wall's end) doesn't count.
    A line that only touches a wall's end counts as crossing where another wall meets it there (so an area can't leak through the joint of two
    walls), but not at a free tip, an end no other wall shares (0.58.0, EB-28: a creature diagonally past a wall's tip was left out of an area). */
const tipCounts = new WeakMap(), tipKey = (x, y) => `${Math.round(x * 1e6)},${Math.round(y * 1e6)}`;
function tipsOf(walls) {
  let m = tipCounts.get(walls); if (m) return m;
  m = new Map(); for (const [p, q] of walls) for (const e of [p, q]) { const k = tipKey(e[0], e[1]); m.set(k, (m.get(k) ?? 0) + 1); }
  tipCounts.set(walls, m); return m;
}
export function crossesWall(a, b, walls = []) {
  const rx = b[0] - a[0], ry = b[1] - a[1]; let tips = null;
  for (const [[x1, y1], [x2, y2]] of walls) {
    const sx = x2 - x1, sy = y2 - y1, den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) continue;   /* parallel: a wall along the line doesn't stop it */
    const t = ((x1 - a[0]) * sy - (y1 - a[1]) * sx) / den, u = ((x1 - a[0]) * ry - (y1 - a[1]) * rx) / den;
    if (!(t > 1e-6 && t < 1 - 1e-6 && u >= -1e-9 && u <= 1 + 1e-9)) continue;
    const end = u <= 1e-7 ? [x1, y1] : u >= 1 - 1e-7 ? [x2, y2] : null;
    if (end) { tips ??= tipsOf(Array.isArray(walls) ? walls : [...walls]); if ((tips.get(tipKey(end[0], end[1])) ?? 0) <= 1) continue; }   /* a free tip */
    return true;
  }
  return false;
}
/** Line of effect between two creatures (0.55.0, EB-9): footprints at a and b (top-left squares, maybe fractional; sizes an and bn in squares), walls in
    squares as `solidWalls` gives them (only solid walls, never trunks: Rhea, 2026-11-07). True when the line between their centres, or between some
    square of one and some square of the other, crosses none. */
export function effectBetween(a, an, b, bn, walls = []) {
  const mid = (p, n) => [p[0] + n / 2, p[1] + n / 2];
  if (!crossesWall(mid(a, an), mid(b, bn), walls)) return true;
  /* each square's centre and four points near its corners (review of 0.55.0: a diagonal Strike past a wall's end, through an open doorway, runs its
     centre line exactly over the wall's last point; a line from inside one square to inside the other that misses every wall is line of effect) */
  const pts = (x, y, w) => [[x + w / 2, y + w / 2], ...[[.2, .2], [.8, .2], [.2, .8], [.8, .8]].map(([a, b]) => [x + a * w, y + b * w])];
  const sq = (p, n) => { if (n <= 1) return pts(p[0], p[1], n); const out = []; for (let i = 0; i < Math.round(n); i++) for (let j = 0; j < Math.round(n); j++) out.push(...pts(p[0] + i, p[1] + j, 1)); return out; };
  const A = sq(a, an), B = sq(b, bn);
  return A.some(p => B.some(q => !crossesWall(p, q, walls)));
}
/** Whether a burst's corner can be reached: line of effect from the caster's centre to it (Rules: a burst needs line of effect to its origin). */
export const burstReachable = (aim, walls = []) => aim.type !== "burst" || !crossesWall(aim.centre, aim.from, walls);
/** Who an area catches. covered: the set of "x,y" squares Foundry says the shape covers; creatures: [{ id, square, size }]; walls: solid wall segments in
    squares (line of effect: only walls that block both movement and sight, never trunks: Rhea, 2026-11-07). A creature off the grid carries `points`
    (Foundry's containment test points, in squares) and is caught if insideAt says one is in the shape, as a placed Region tests it. Otherwise it is caught if any square of its space
    is covered and has line of effect to that square's centre from aim.from (a burst's corner, nudged to the caster's side; the caster's centre for the rest). The caster isn't caught by its own emanation. */
export function caughtBy(aim, covered, creatures = [], walls = [], selfId = null, insideAt = null, originElev = 0) {
  const out = [];
  for (const c of creatures) {
    if (aim.type === "emanation" && c.id === selfId) continue;
    const gap = verticalGap(originElev, c); if (gap > (aim.size ?? 0)) continue;   /* height (0.13.0): a flier above the area, or a creature below a flier's area */
    /* off the grid (points, in squares): where it really is, as Foundry tests a token against a Region (insideAt), with line of effect to that point */
    const hit = c.points && insideAt ? c.points.some(p => insideAt(p) && burstNear(aim, [Math.floor(p[0]), Math.floor(p[1])], gap) && !crossesWall(aim.from ?? aim.origin, p, walls))
      : squaresOf(c.square, c.size ?? 1).some(([x, y]) => covered.has(`${x},${y}`) && burstNear(aim, [x, y], gap) && !crossesWall(aim.from ?? aim.origin, [x + 0.5, y + 0.5], walls));
    if (hit) out.push(c.id);
  }
  return out;
}
/** 0.58.0 (EB-54): a burst spreads in every direction from its corner, so a square under a creature high up counts only if the corner reaches the
    creature in three dimensions, measured as PF2e measures a diagonal (every second diagonal square counts 10 ft) with the height as the third
    axis; before, any covered square counted at any height up to the burst's size (a cylinder). Other shapes are unchanged. gap: feet above or below.
    Across, the square touching the corner counts 1; the height counts as the module counts it for reach and flying (`verticalGap`, 5 ft up next to
    a creature is within 5 ft), so a creature 10 ft up beside the corner is within a 10-ft burst, as before. An off-grid creature is tested at the
    square under each of its points. */
export function burstNear(aim, [x, y], gap = 0) {
  if (aim?.type !== "burst" || !(gap > 0) || !Array.isArray(aim.origin)) return true;
  const [ox, oy] = aim.origin, dx = x >= ox ? Math.ceil(x + 1 - ox) : Math.ceil(ox - x), dy = y >= oy ? Math.ceil(y + 1 - oy) : Math.ceil(oy - y);
  const both = (a, b) => Math.max(a, b) + Math.floor(Math.min(a, b) / 2);
  return both(both(dx, dy), Math.ceil(gap / 5)) * 5 <= (aim.size ?? 0);
}
/** How far a creature is above or below an area's starting height, in feet: 0 when its height span (elev up to top) includes it. A creature with no
    height given stands on the ground. Areas are measured from their origin in every direction (a burst spreads out from its point, a cone or line
    from the caster's height), so one whose size is less than the gap misses it; the horizontal part is the map's own test. origin: a height, or an emanation's caster span
    { elev, top }. */
export function verticalGap(origin = 0, c = {}) {
  const o = typeof origin === "number" ? { elev: origin, top: origin } : { elev: Number(origin?.elev) || 0, top: origin?.top != null ? Number(origin.top) : Number(origin?.elev) || 0 };
  const bottom = Number(c.elev) || 0, top = c.top != null ? Number(c.top) : bottom;
  return Math.max(0, bottom - o.top, o.elev - top);
}
/** The allies (and the monster itself) an area would catch, as labels, so a plan can be refused naming them. labelOf(id) gives a label for a creature
    the monster knows is on its side, or null; only those can be named, so a creature the GM hid never shows up in the words. */
export function alliesCaught(ids = [], labelOf = () => null) { return ids.map(labelOf).filter(Boolean); }
/** 0.66.0 (the Darkmoon Vale game of 2026-12-12: a line spell aimed one square off caught one foe where it could have caught more): the aims worth
    testing for an area from where the caster stands, as plan steps ({ at } or { toward }), before Foundry says what each covers. me: { square, size };
    foes: [{ square, size }] the creatures it means to catch; range: a burst's range in feet (null: a corner of its own space; touch: give its reach).
    A cone or line: pointed at each foe's squares and the squares round them (a line turns in 5° steps, so a square beside a foe can be the aim that
    lines up two of them); a burst: every corner within the burst's radius of a foe, in range, those near most foes first; an emanation: itself. At most `cap`. */
export function aimCandidates(area, me, foes = [], { range = null, cap = 160 } = {}) {
  if (!placeable(area) || !isPoint(me?.square)) return [];
  const type = area.type === "cylinder" ? "burst" : area.type, r = Math.ceil(Number(area.size) / 5), n = me.size ?? 1, out = [], seen = new Set();
  const add = (k, step) => { if (seen.has(k) || out.length >= cap) return; seen.add(k); out.push(step); };
  if (type === "emanation" || type === "space") return [{}];
  const near = (sq, size, d) => { const xs = []; for (let x = sq[0] - d; x < sq[0] + size + d; x++) for (let y = sq[1] - d; y < sq[1] + size + d; y++) if (x >= 0 && y >= 0) xs.push([x, y]); return xs; };
  const inMe = ([x, y]) => x >= me.square[0] && x < me.square[0] + n && y >= me.square[1] && y < me.square[1] + n;
  if (type === "cone" || type === "line") {
    const c = [me.square[0] + n / 2, me.square[1] + n / 2], step = type === "cone" ? 45 : 5;
    const order = [...foes.flatMap(f => near(f.square, f.size ?? 1, 0)), ...foes.flatMap(f => near(f.square, f.size ?? 1, 1))];   /* the foes' own squares first */
    for (const sq of order) { if (inMe(sq)) continue;
      const deg = Math.round(Math.atan2(sq[1] + 0.5 - c[1], sq[0] + 0.5 - c[0]) * DEG / step) * step; add(((deg % 360) + 360) % 360, { toward: sq }); }
    return out;
  }
  /* a burst: corners round each foe in range as the plan check measures it, from the caster's height (u-220) (the nearest of the four squares round the corner), the ones near most foes
     first before the cap (review 2: raster order with a cap tested only the first foes' corners) */
  const d5 = q => distanceBetween({ x: me.square[0], y: me.square[1], size: n, elev: me.elev ?? 0, depth: me.depth }, { x: q[0], y: q[1], size: 1 }), all = [];
  for (const f of foes) for (let x = f.square[0] - r; x <= f.square[0] + (f.size ?? 1) + r; x++) for (let y = f.square[1] - r; y <= f.square[1] + (f.size ?? 1) + r; y++) {
    if (x < 0 || y < 0 || seen.has(`${x},${y}`)) continue; seen.add(`${x},${y}`);
    if (range == null) { if (!(x >= me.square[0] && x <= me.square[0] + n && y >= me.square[1] && y <= me.square[1] + n)) continue; }
    else if (Math.min(...[[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]].map(d5)) > range) continue;
    const near = foes.filter(g => squaresOf(g.square, g.size ?? 1).some(([a, b]) => Math.hypot(a + 0.5 - x, b + 0.5 - y) <= r)).length;   /* as Foundry counts a burst: a square's centre inside it */
    all.push({ k: near, step: { at: [x, y] } });
  }
  return all.sort((a, b) => b.k - a.k).slice(0, cap).map(c => c.step);
}
/** The best few of the tested aims: most foes caught, none of its friends; a set of foes another aim already catches (or catches more than) is left out.
    tried: [{ step, foes: [labels], down?: [labels], friends: number }]. `foes` are the standing foes it perceives; `down` the ones it sees are Down
    (0.66.1, EB-63): they never count toward an aim's rank, and of two aims that catch the same standing foes the one that catches fewer Down ones wins. */
export function bestAims(tried = [], keep = 3) {
  const ok = tried.filter(t => t.foes.length && !t.friends).sort((a, b) => b.foes.length - a.foes.length || (a.down?.length ?? 0) - (b.down?.length ?? 0)), out = [];
  for (const t of ok) { if (out.some(o => t.foes.every(f => o.foes.includes(f)))) continue; out.push(t); if (out.length >= keep) break; }
  return out;
}
