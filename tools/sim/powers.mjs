/* Reads an area power out of a stat block's own text and links: which squares, which save, what each degree of it does, and how long until it can be used again. By rule, never by a
   creature's name. The module's own readers do the first half (`abilityArea`, `abilityWait`, `areaSpares`); what they leave to the GM is read here, sentence by sentence. EVERY SENTENCE HAS TO BE
   ACCOUNTED FOR: what is known is taken out of it, and if what is left still says anything a rule could hang on (a number, a condition, "until", "instead" ...) the power is only "part" played and
   the sentence is given as the reason. So a wording nobody thought of lowers the verdict; it never raises it. */
import { abilityArea, savePower } from "../../scripts/area.mjs";
import { abilityWait, areaSpares, readable } from "../../scripts/wording.mjs";
import { damageMask } from "./rules.mjs";

/** The conditions the simulator plays, by number, and their words. The first six are status penalties. */
export const C = { FRIGHTENED: 0, SICKENED: 1, CLUMSY: 2, ENFEEBLED: 3, STUPEFIED: 4, DRAINED: 5, SLOWED: 6, STUNNED: 7, OFFGUARD: 8, IMMOBILIZED: 9, FLEEING: 10, DAZZLED: 11, PARALYZED: 12, FATIGUED: 13, SPEED: 14, HEARTENED: 15, STRONGER: 16, GUARDED: 17, STEADIER: 18 };
export const C_NAME = ["frightened", "sickened", "clumsy", "enfeebled", "stupefied", "drained", "slowed", "stunned", "off-guard", "immobilized", "fleeing", "dazzled", "paralyzed", "fatigued", "slower", "better at attacks", "better at damage", "better guarded", "better at saves"];   /* slower: a penalty to its Speeds, in feet. The last four are status bonuses: to attack rolls, to damage, to AC, to saves */
export const VALUED_C = new Set([0, 1, 2, 3, 4, 5, 6, 7, C.SPEED, C.HEARTENED, C.STRONGER, C.GUARDED, C.STEADIER]);
/** These end by themselves (or never within a fight: drained); the others need the text to say for how long. */
const NATURAL = new Set([C.FRIGHTENED, C.SICKENED, C.DRAINED, C.STUNNED]);
/** How long: counted at the start of its maker's turns, at the end of the victim's own, or up to the start of the victim's own. */
export const AT = { MAKER: 0, OWN_END: 1, OWN_START: 2 };

const topSplit = s => { const out = []; let d = 0, a = 0; for (let k = 0; k <= s.length; k++) { const c = s[k]; if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; if (k === s.length || c === "," && !d) { out.push(s.slice(a, k)); a = k + 1; } } return out; };
/** "(2d6+4)[bludgeoning],1d6[persistent,fire]" as pieces { n, d, flat, type, mask, pers }, or null when any of it can't be read. */
export function damageParts(link, traits = []) {
  const out = []; for (const p of topSplit(String(link).split("|")[0])) { const m = /^\(?(?:(\d+)d(\d+))?([+-]?\d+)?\)?\[([a-z,-]+)\]$/.exec(p.replace(/\s/g, "")); if (!m || !m[1] && !m[3]) return null;
    const words = m[4].split(","), pers = words.includes("persistent") || words.includes("bleed"), type = words.find(w => !["persistent", "splash", "precision", "healing"].includes(w)); if (words.includes("healing") || words.includes("splash") || !type) return null;
    out.push({ n: Number(m[1] ?? 0), d: Number(m[2] ?? 1), flat: Number(m[3] ?? 0), type, mask: damageMask(type, traits), pers }); }
  return out.length ? out : null;
}
const LINK = /@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\]/g;
export const damageLinks = html => [...String(html).matchAll(LINK)].map(m => m[1]);

const VALUED = "Frightened|Sickened|Clumsy|Enfeebled|Stupefied|Drained|Slowed|Stunned", BARE = "Off-Guard|Immobilized|Fleeing|Dazzled|Paralyzed|Fatigued";
const COND = new RegExp(String.raw`\b(?:(${VALUED}) (\d)|(${BARE}))\b`, "gi");
const SPAN = String.raw`for (?:(\d+)d(\d+)|(\d+)) (round|minute)s?`, UNTIL = String.raw`until the end of (?:its|their) next turn|until (?:the (?:start|beginning) of )?(?:its|their) next turn|until the (?:start|beginning) of the [\w' -]+?'s next turn`;
/* what a text gives: { conds: [{ k, v, rounds: { n, d, flat }, at }], prone, push, pers: [link], left: what nothing here has read } */
let lasts = null;   /* a spell's own length, for conditions its text gives without one */
function effects(text) {
  const out = { conds: [], prone: false, push: 0, pers: [], noEnd: [] }; let s = text;
  const times = []; s = s.replace(new RegExp(String.raw`\b(?:${SPAN}|${UNTIL})\b`, "gi"), (all, n, d, flat, unit, at) => {
    times.push({ at, rounds: unit ? n ? { n: +n * (unit === "minute" ? 10 : 1), d: +d, flat: 0 } : { n: 0, d: 1, flat: +flat * (unit.toLowerCase() === "minute" ? 10 : 1) } : { n: 0, d: 1, flat: 1 }, how: unit ? AT.MAKER : /end of/i.test(all) ? AT.OWN_END : /until the (?:start|beginning) of the/i.test(all) ? AT.MAKER : AT.OWN_START }); return " ".repeat(all.length); });
  s = s.replace(COND, (all, a, v, b, at) => { const k = C_NAME.indexOf((a ?? b).toLowerCase()), t = times.find(x => x.at > at) ?? null, one = { k, v: Number(v ?? 1), rounds: null, at: AT.MAKER };
    if (!NATURAL.has(k)) { if (t) { one.rounds = t.rounds; one.at = t.how; t.used = true; } else if (lasts) { one.rounds = lasts.rounds; one.at = lasts.at; } else out.noEnd.push(all); } out.conds.push(one); return " ".repeat(all.length); });
  s = s.replace(/\b(?:takes? |has |have )?(?:an? )?[–-](\d+)-foot (?:status |circumstance )?penalty to (?:its|their|all(?: its| their)?) (?:land )?Speeds?\b/gi, (all, v, at) => { const t = times.find(x => x.at > at) ?? null; if (t) t.used = true; else if (!lasts) out.noEnd.push(all); out.conds.push({ k: C.SPEED, v: Number(v), rounds: t?.rounds ?? lasts?.rounds ?? null, at: t?.how ?? lasts?.at ?? AT.MAKER }); return " ".repeat(all.length); });
  if (times.some(t => !t.used)) out.span = times.find(t => !t.used);   /* a length with nothing to hang it on: "but for 1 minute" */
  s = s.replace(/\bpushed (?:back |away )?(\d+) feet\b/gi, (_, n) => { out.push = +n; return " "; }).replace(/\b(?:knocked |falls? |fall |lands? )?prone\b/gi, () => { out.prone = true; return " "; });
  s = s.replace(/\btakes? (?:an? (?:additional|extra) )?⟨dmg:(\w)⟩(?: \w+){0,3}?(?: damage)?/gi, (_, k) => { out.pers.push(k.charCodeAt(0) - 97); return " "; });
  out.left = s.replace(/\s+/g, " ").trim(); return out;
}
/* a word in what is left that a rule could hang on */
const TELLS = /\d|\b(?:instead|until|unless|while|as long as|remains?|lasts?|lingers?|during|difficult|conceal\w*|Speeds?|penalt(?:y|ies)|bonus|cannot|can't|can|chooses?|choice|either|DC|immun\w+|blind(?:ed)?|dazzled|confused|paralyzed|fascinated|deafened|fatigued|doomed|unconscious|petrified|controlled|grabbed|restrained|hidden|invisible|undetected|frightened|sickened|slowed|stunned|clumsy|stupefied|enfeebled|drained|immobilized|fleeing|off-guard|Strikes?|Strides?|Steps?|Fly(?! about)|jumps?|leaps?|reload|Interact|Sustains?|additional(?:ly)?|extra|increases?|decreases?|reduced|also|if|when|whenever|each time|disease|curse|exposed|undead|unholy|holy creatures?|spells?|trigger|loses?|destroyed|gains?|regains?|heals?|after|every|types?|ignoring|half|double|critical\w*|fails?|succeeds?|affected|automatically|permanent\w*|random\w*|roll|swallow\w*|knocked|pushed|pulled|moves?)\b/i;
const flat = s => s.replace(/\s+/g, " ").trim();
const NONE = () => ({ mult: 0, conds: [], prone: false, push: 0, pers: [] });

/** An action's item as an area power, or null when it holds none. Out: { verdict, why, power } (power: null when nothing of it is played):
    { name, type, size, range (feet, for a burst; null: from its own space), save, dc, cost, parts, res: [critical failure, failure, success, critical success], each { mult, conds, prone, push, pers },
      wait ({ n, d, flat } rounds, or null), immune (rounds), immuneTo (which degrees), shared (all of its kind share that), foesOnly, spares, traits, html }. */
export function readArea(item, owner = "") {
  const html = String(item.system.description?.value ?? ""), A = abilityArea(html); return A ? readPowerOf(item, owner, A, html) : readSwarm(item, owner, html);
}
/* "Each enemy in the swarm's space takes ... damage": an area of its own squares and no more. Whom it exposes to an affliction besides (power.exposes: the text after "exposed to" or "plus") is settled in cards.mjs */
function readSwarm(item, owner, raw) {
  let html = raw.replace(/’/g, "'"); const S = savesIn(html), M = new RegExp(String.raw`Each enemy in (?:the|its) (?:[\w' -]+? )?(?:space|area) takes (${PART}*?)(?: damage)`, "i").exec(html); if (!M || S.length !== 1 || !S[0].dc) return null; let exposes = null, on = "";
  html = html.replace(/(?: plus | and is exposed to )([a-z' -]+)\./i, (_, n) => { exposes = n; on = "harm"; return "."; }).replace(/A creature that fails its save is exposed to ([a-z' -]+)\./i, (_, n) => { exposes = n; on = "fail"; return ""; });
  const links = damageLinks(html).map(l => damageParts(l)), at = links.findIndex(l => l && !l.every(p => p.pers)), r = readPowerOf(item, owner, { area: { type: "emanation", size: 0 }, save: { stat: S[0].stat, basic: S[0].basic }, dc: S[0].dc, damaging: at >= 0, damageAt: Math.max(0, at), spares: { foes: true } }, html); if (r.power && exposes) Object.assign(r.power, { exposes, exposesOn: on }); return r;
}
/** "The leaper Strides and makes a claw Strike at the end of that movement": { verdict, why, charge: { name, cost, moves, with (which Strike), wait } } or null. */
export function readCharge(item) {
  const text = readable(String(item.system.description?.value ?? ""), { marks: true }).replace(/’/g, "'"), m = /^(?:Effect:? )?The [\w' -]+? Strides(?: up to its Speed| (twice))?,?(?: and| then| and then)? (?:then )?makes an? (?:([\w' -]+?) )?Strike(?: at the end of (?:that|its|the) (?:movement|move|Stride))?(?: against [\w ]{0,40}reach)?\./i.exec(text.trim()); if (!m) return null;
  const rest = text.trim().slice(m[0].length).replace(/If the [\w' -]+ began this action Hidden, it remains hidden until after the attack\./i, " "), f = item.system.frequency; if (TELLS.test(rest)) return { verdict: "part", why: `not played: "${flat(rest).slice(0, 140)}"`, charge: charge() }; return { verdict: "played", why: "a Stride and a Strike for its actions", charge: charge() };
  function charge() { return { name: item.name, cost: Number(item.system.actions?.value) || 1, moves: m[1] ? 2 : 1, with: (m[2] ?? "").toLowerCase(), wait: f ? { n: 0, d: 1, flat: /round|turn/.test(f.per) ? 1 : 6000 } : null }; }
}
/** A Fly with a Strike in it (--flying), out of the entry's own words: { name, cost, times (its fly Speed once or twice over), hits (how many Strikes, each at another), through (it may strike at any point of the way and fly on), forward and drops (feet it must go on and come down), straight, takes (a hit seizes or throws down), claw: words for the Strikes it may use } or null. Without the switch nothing reads it, and the count of what is played (cover.mjs) says "not" as before */
export function readDive(name, text, cost) {
  const t = text.replace(/’/g, "'"), num = { a: 1, an: 1, one: 1, two: 2 }; if (!/\bFl(?:y|ies)\b/i.test(t) || /Requirements?|Trigger/.test(t)) return null; const s = /makes? (an?|one|two) ([\w ]+?) Strikes?\b/i.exec(t); if (!s) return null;
  const through = /at any point (?:during|along)/i.test(t), feet = r => Number(r.exec(t)?.[1] ?? 0), forward = feet(/forward at least (\d+) feet/i), drops = feet(/descend(?:ing)? at least (\d+) feet/i); if (!through && !drops) return null;
  return { name, cost: cost || 1, times: /double (?:its|their) fly Speed/i.test(t) ? 2 : 1, hits: num[s[1].toLowerCase()], through, forward, drops, straight: /in a straight line/i.test(t), takes: /automatically Grab/i.test(t), claw: s[2].toLowerCase().split(/ or |, /).map(w => w.trim().replace(/s$/, "")) };
}
/** "Trample": { most (the biggest size it goes over, as a rank), with (whose damage), parts, dc, cost, prone } or null. */
export function readTrample(item) {
  const html = String(item.system.description?.value ?? ""), S = savesIn(html)[0], text = readable(html, { marks: true }), m = /^\s*(Tiny|Small|Medium|Large|Huge|Gargantuan)(?: or smaller)?,\s*([\w' -]+?),/i.exec(text), size = /^\s*(Tiny|Small|Medium|Large|Huge|Gargantuan)/i.exec(text); if (!size || S?.stat !== "reflex" || !S.dc) return null; const l = damageLinks(html)[0], own = text.split("\n")[0].replace(/creatures that fail the save are also knocked Prone/i, " ");
  return { name: item.name, most: ["tiny", "small", "medium", "large", "huge", "gargantuan"].indexOf(size[1].toLowerCase()), with: (m?.[2] ?? "").toLowerCase(), parts: l ? damageParts(l) : null, dc: S.dc, cost: Number(item.system.actions?.value) || 3, prone: /also knocked Prone/i.test(text), odd: /\b(?:also|instead|plus)\b/i.test(own) };
}
/* the same reading for all of them. A: what the module's reader (or this file) knows: { area or null, range, save: { stat, basic } or null (no save: `res[1]` is a hit, `res[0]` a critical one), dc, damaging, damageAt, spares }.
   html: the text, with what was dealt with before (whom it is aimed at, what it asks) taken out */
function readPowerOf(item, owner, A, html) {
  const traits = item.system.traits?.value ?? [], not = why => ({ verdict: "not", why, power: null }), cost = Number(item.system.actions?.value) || 0;
  let dn = 0; const text = readable(html, { marks: true }).replace(/⟨damage⟩/g, () => `⟨dmg:${String.fromCharCode(97 + dn++)}⟩`).replace(/(\w)’(\w)/g, "$1'$2"), links = damageLinks(html).map(l => damageParts(l));
  if (/\bTrigger\b/.test(text)) return not("it waits for a trigger"); if (/\bRequirements?\b/.test(text)) return not(`it has a requirement: ${/Requirements?:? ([^\n]*)/.exec(text)?.[1].slice(0, 90) ?? ""}`);
  if (A.byActions || A.shrunk) return not("a troop's attack"); if (A.later) return not("its save comes later, or again, as creatures enter or stay"); if (A.save && !A.dc) return not("no DC in its text"); if (A.area?.type === "burst" && A.range == null) return not("a burst with no range in its text");
  if (/\b(?:Strides?|Flies|Leaps?|jumps?|Burrows?|Swims?|makes? (?:a|an|one|two|three)\b[^.]*\bStrikes?|Strikes (?:an?|one|with)|the Strike hits)\b/.test(text)) return not("it moves or Strikes in the same action"); if (/\bone of the following\b|<ol>|<ul>|<table/i.test(html)) return not("its effect is chosen or rolled from a list");
  if (/\bafter (?:\d+|an?|one) (?:round|minute|hour)s?\b/.test(text)) return not("it happens later, not as it is used");
  if (item.system.actionType?.value === "free" && !cost) return not("a free action whose time its text doesn't say");
  const own = new Set(String(owner).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2)), loose = [], why = [], used = new Set(A.damaging ? [A.damageAt] : []), res = [NONE(), NONE(), NONE(), NONE()], rows = [null, null, null, null], body = [];
  if (A.save?.basic) [2, 1, .5, 0].forEach((m, k) => { res[k].mult = m; }); if (!A.save && A.damaging) res[0].mult = res[1].mult = 1;
  let immune = 0, immuneTo = [], shared = false, said = !A.save || A.save.basic || !A.damaging;
  /* "temporarily immune for 1 minute": taken out of a sentence wherever it stands. on: the degrees it goes with */
  const immunity = (s, on) => s.replace(/(?:(?:An? |Any |Each |The )?(?:creature|enemy|target)s? (?:that|who) succeeds?(?: at (?:its|the|this) sav\w+(?: throw)?)? (?=is|are|becomes?)|Regardless of (?:the|a) (?:results?|outcome)(?: of [\w' ]+?)?, |Once a creature attempts this save, |On a success, |(?:,| and|,? after which) ?)*(?:affected |(?:the|each|an?|all) )*(?:creatures?|enem(?:y|ies)|it(?:'s| is)|they(?:'re| are)|is|are)?(?: (?:is|are))?(?: then)? ?(?:temporarily )?immune(?: to ((?:(?!\bfor\b)[^.])*?))? for (\d+) (minute|hour)s?/i, (all, to, n, unit) => {
    if (to && /\bbeing\b/i.test(to)) return all; if (to && !/^(?:further |all |this |the |its )/i.test(to) && !to.toLowerCase().includes(String(item.name).toLowerCase().replace(/s$/, ""))) return all; immune = Math.max(immune, +n * (unit === "hour" ? 600 : 10)); for (const d of on ?? (/On a success|(?:that|who) succeed/i.test(all) ? [2, 3] : [0, 1, 2, 3])) if (!immuneTo.includes(d)) immuneTo.push(d); if (/^all /i.test(to ?? "")) shared = true; return " "; });
  const degreeOf_ = { "critical failure": 0, failure: 1, success: 2, "critical success": 3 };
  const blame = s => { const c = flat(s); if (!loose.includes(c)) loose.push(c); };
  const give = (d, e, whole) => { const r = res[d]; for (const c of e.conds) { if (!NATURAL.has(c.k) && !c.rounds) continue; const old = r.conds.findIndex(x => x.k === c.k); if (old >= 0) r.conds.splice(old, 1); r.conds.push(c); } r.prone ||= e.prone; r.push = e.push || r.push;
    for (const k of e.pers) { used.add(k); if (!links[k]) { blame(whole); continue; } if (links[k].every(p => p.pers)) r.pers.push(...links[k]); else blame(whole); } if (e.noEnd.length) blame(whole); };
  /* what a failure does, with "(or ... on a critical failure)" in it */
  const onFail = (t, whole) => {
    let crit = null; let main = t.replace(/\((?:or|and) ([^()]*?) on a critical failure\)|\(([^()]*?) on a critical failure\)|\(on a critical failure, (?:the creature|it) (?:also )?([^()]*)\)|; on a critical failure, (?:it's |it is |the creature is |the duration is )?([^.()]*)/i, (_, a, b, c, d) => { crit = { t: a ?? b ?? c ?? d }; return " "; });
    const e = effects(main); give(1, e, whole); give(0, e, whole);
    if (crit) { const span = new RegExp(String.raw`^(?:for )?(?:(\d+)d(\d+)|(\d+)) (round|minute)s?$`, "i").exec(crit.t.trim()), lasting = e.conds.find(c => c.rounds);
      if (span) { const by = span[4].toLowerCase() === "minute" ? 10 : 1, r = span[1] ? { n: +span[1] * by, d: +span[2], flat: 0 } : { n: 0, d: 1, flat: +span[3] * by }; res[0].conds = res[0].conds.map(c => c.rounds ? { ...c, rounds: r, at: AT.MAKER } : c); }
      else if (/^\d+ feet$/.test(crit.t.trim()) && !e.push) blame(whole);   /* a longer way of something that isn't played ("pushed downward") */
      else { const x = effects(/^\d+ feet$/.test(crit.t.trim()) ? `pushed ${crit.t}` : crit.t); if (lasting) { for (const c of x.conds) if (!c.rounds && !NATURAL.has(c.k)) { c.rounds = lasting.rounds; c.at = lasting.at; } x.noEnd = []; } give(0, x, whole); if (TELLS.test(x.left)) blame(whole); } }
    return e;
  };
  for (const line of text.split("\n")) {
    const row = /^(Critical Success|Success|Failure|Critical Failure)\b[:.]?\s*(.*)$/.exec(line.trim());
    if (row) { rows[degreeOf_[row[1].toLowerCase()]] = row[2]; continue; }
    for (const s of line.split(/(?<=[.!?])\s+(?=[A-Z⟨"'])/)) if (s.trim()) body.push(s.trim());
  }
  for (const whole of body) {
    let s = whole.replace(/^Effect:? /, ""); if (/^Frequency\b/.test(s)) { s = s.replace(/^Frequency:? (?:only )?once (?:per|every) (?:\d+ )?\w+\.?/, ""); if (!s.trim()) continue; }
    s = immunity(s, /\bcritically succeed\b/.test(s) ? [3] : null);
    /* its own wait, which abilityWait has counted */
    s = s.replace(/^(?:The |It |They |An? )?[^.;]{0,60}?(?:can't|cannot) ([^.;,]*?)\b(?:for|again for) (?:the next )?(?:\d+d\d+|\d+) (?:rounds?|minutes?|hours?)/i, (all, x) => / or | and /.test(x) ? all : " ").replace(/^The [\w' -]+ can use this ability once every (?:\d+d\d+|\d+)(?: rounds?)+/i, " ").replace(/^@?Effect: .*$/, "");
    /* something it does to itself */
    const me = /^(?:The |It |They )([\w-]+)?/.exec(s), self = me && !A.spell && (/^(?:It|They)\b/.test(s) || own.has((me[1] ?? "").toLowerCase()));
    if (self && !/⟨check⟩|⟨area⟩/.test(s) && (new RegExp(COND.source, "i").test(s) || /\b(?:blinded|dazzled|fatigued|deafened|stunned|unconscious)\b/i.test(s) || /\b(?:takes?|loses?) ⟨?dmg|\btakes? ⟨dmg/.test(s))) return not(`it costs the creature itself something: ${flat(whole).slice(0, 90)}`);
    let m;
    if ((m = /^(?:(?:An? |Each |Any )?(?:creatures?|enem(?:y|ies)|targets?)|Those) (?:that|who) (critically )?fails?(?: (?:its|their|the|this) (?:saves?|saving throws?))?,? (.*)$/i.exec(s))) {
      let t = m[2]; if (m[1]) { const e = effects(t); give(0, e, whole); if (TELLS.test(e.left.replace(/\balso\b/gi, ""))) blame(whole); continue; }
      const e = onFail(t, whole); if (TELLS.test(e.left.replace(/\balso\b/gi, "")) || e.span) blame(whole); continue; }
    if ((m = /^On a failure, (?:(?:a|the|each) (?:creature|enemy|target)|it|they|the target)(?:'s|'re)? (.*)$/i.exec(s))) {
      let u = m[1]; if (A.damaging && links[A.damageAt] && !links[A.damageAt].every(p => p.pers)) u = u.replace(/\btakes? (?:an? (?:additional|extra) )?⟨dmg:(\w)⟩(?: damage)?(?: and)?/i, (all, k) => { if (k.charCodeAt(0) - 97 !== A.damageAt) return all; if (A.save && !A.save.basic) { res[0].mult = res[1].mult = 1; said = true; } return " "; });
      const e = onFail(u, whole); if (TELLS.test(e.left)) blame(whole); continue; }
    if ((m = /^(?:Any|Each|All) (.*?) (?:becomes?|is|are) (.*?) unless (?:it|they) succeeds? at a ⟨check⟩ (?:save|saving throw)(?:; those (?:who|that) critically succeed(.*))?\.?$/i.exec(s))) {
      const e = effects(m[2]); give(1, e, whole); give(0, e, whole); if (TELLS.test(e.left) || TELLS.test(m[1].replace(/⟨[^⟩]*⟩/g, " ").replace(/\bnon-\w+/g, " ")) || m[3] && TELLS.test(immunity(m[3], [3]))) blame(whole); continue; }
    if ((m = /^(.*?)\bmust succeed (?:at )?a ⟨check⟩ (?:save|saving throw) or (.*)$/i.exec(s))) {
      if (rows.some(Boolean)) { if (TELLS.test(m[1])) blame(whole); continue; }   /* the degrees below say it exactly */
      const t = m[2], hit = [...t.matchAll(/\btakes? ⟨dmg:(\w)⟩/gi)].map(x => x[1].charCodeAt(0) - 97); let u = t;
      if (A.damaging && hit.includes(A.damageAt) && links[A.damageAt] && !links[A.damageAt].every(p => p.pers)) { res[0].mult = res[1].mult = 1; said = true; u = t.replace(/\btakes? ⟨dmg:\w⟩ damage(?: and)?/i, " "); }
      else if (hit.includes(A.damageAt)) said = true;
      const e = onFail(u, whole); if (TELLS.test(e.left) || TELLS.test(m[1])) blame(whole); continue; }
    /* flavour, and the sentence that says whom and how much: nothing a rule could hang on may be left in it */
    const rest = s.replace(/\b(?:to |up to |within |with )?(?:a )?range of \d+ feet\b|\b(?:up to|within|to) \d+ feet(?: away| of the \w+)?\b/gi, " ").replace(/\{[^}]*\}/g, " ").replace(/\b(?:after which|if) they\b\s*$/i, " ").replace(/⟨[^⟩]*⟩/g, " ").replace(/\beach living creature|\bliving creatures?|\bevery (?:creature|direction)\b/gi, " ").replace(/\ball types? of\b/gi, " ").replace(/\bmust attempt a\b/gi, " ").replace(/\bon the ground\b|\bin every direction\b/gi, " ");
    if (TELLS.test(rest)) blame(whole);
  }
  /* the four results */
  for (const d of [1, 0, 2, 3]) { let t = rows[d]; if (t === null) continue; const whole = `${["Critical Failure", "Failure", "Success", "Critical Success"][d]} ${t}`;
    /* what holds only for some ("plus if the creature is unholy", "Animals are Slowed") isn't given to all */
    const cut = t.split(/(?<=\.)\s+(?=[A-Z])/).filter(x => !/^(?!Creatures|Targets)[A-Z][a-z]+s (?:are|that|who)\b/.test(x)).map(x => x.replace(/,? ?(?:plus |and |but )?\b(?:if|unless)\b.*$/i, ".")).join(" "); if (cut !== t) blame(whole); t = immunity(cut, [d]);
    if (/^As (success|failure)\b/i.test(t)) { const from = /^As success/i.test(t) ? 2 : 1; res[d] = { ...res[from], conds: [...res[from].conds], pers: [...res[from].pers] }; t = t.replace(/^As (?:success|failure),?(?: but| except| and)?/i, " "); }
    const m = /\btakes? (half|full|double|no) damage\b/i.exec(t); if (m) { res[d].mult = { half: .5, full: 1, double: 2, no: 0 }[m[1].toLowerCase()]; said = true; t = t.replace(m[0], " "); }
    t = t.replace(/\b(?:The creature|It|The target) is (?:unaffected|not affected)\b|\bNo effect\b/i, " ");
    const e = effects(t); if (e.span && e.conds.length === 0 && res[d].conds.length) { res[d].conds = res[d].conds.map(c => c.rounds ? { ...c, rounds: e.span.rounds, at: e.span.how } : c); delete e.span; } give(d, e, whole);
    if (e.span || TELLS.test(e.left.replace(/\balso\b/gi, " "))) blame(whole); }
  if (rows.some(Boolean) && rows.some(t => t === null) && rows[1] === null) blame("its results are not all given");
  if (A.free) for (const k of A.free) used.add(k);
  const main = A.damaging ? links[A.damageAt] : []; if (!main) why.push("its damage isn't read"); const parts = main ?? [];
  if (A.damaging && !said && rows.some(Boolean)) { why.push("damage that comes only in some cases"); main?.splice(0); }
  else if (A.damaging && !said) { [2, 1, .5, 0].forEach((m, k) => { res[k].mult = m; }); why.push("its text doesn't say its save is basic: played as if it did"); }
  links.forEach((l, k) => { if (!used.has(k)) why.push("more damage in its text than is played"); });
  for (const l of loose) why.push(`"${l.length > 150 ? `${l.slice(0, 149)}…` : l}"`);
  const does = res.some(r => r.mult && parts.length || r.conds.length || r.prone || r.push || r.pers.length); if (!does) return not(why[0] ?? "nothing it does is played");
  const w = abilityWait(html, item.name, { frequency: !!item.system.frequency }), freq = item.system.frequency; let wait = null;
  if (w && w.own !== false) { const m = /^(\d+)d(\d+)$/.exec(w.dice); wait = m ? { n: +m[1], d: +m[2], flat: 0 } : { n: 0, d: 1, flat: Number(w.dice) || 1 }; if (w.times > 1) { wait.flat = wait.flat * w.times || 40; wait.n = 0; } }
  else if (freq) wait = { n: 0, d: 1, flat: /round|turn/.test(freq.per) ? 1 : /^PT(\d+)M$/.test(freq.per) ? 10 * Number(/\d+/.exec(freq.per)[0]) : freq.per === "minute" ? 10 : 6000 };
  /* a thing thrown or used up runs out, and this text says neither how many it has nor how long until the next */
  if (!wait && !A.spell && A.area && (/\b(?:throws?|tosses|hurls?|lobs?|launch(?:es)?) (?:an?|one|its|their) /i.test(text) || traits.some(t => ["consumable", "alchemical", "bomb", "thrown"].includes(t)))) why.push("no limit stated");
  const more = why.length ? [...new Set(why)] : [];
  return { verdict: more.length ? "part" : "played", why: more.length ? `not played: ${more.join(" ")}` : A.area ? "an area, a save and what each result does" : A.save ? "a save and what each result does" : "what it does, with no save",
    power: { name: item.name, type: A.area?.type ?? "one", size: A.area?.size ?? 0, range: A.area && A.area.type !== "burst" ? null : A.range ?? null, save: A.save?.stat ?? null, dc: A.dc ?? 0, cost: cost || 1, parts, res, wait, immune, immuneTo, shared, foesOnly: !!A.spares?.foes, spares: A.spares ?? null, traits, html: String(item.system.description?.value ?? ""), ...(A.needs ? { needs: A.needs } : {}) } };
}
const CHECK = /@Check\[([^\]]*)\]/g;
/* the saves asked for in a text: { stat, basic, dc } each */
const savesIn = html => [...String(html).matchAll(CHECK)].map(m => m[1].split("|").map(x => x.trim())).map(p => ({ stat: p[0].replace(/^type:/, ""), basic: p.some(x => /^basic(?::true)?$/.test(x)), dc: Number(/^dc:(\d+)$/.exec(p.find(x => /^dc:\d+$/.test(x)) ?? "")?.[1] ?? 0) })).filter(c => ["reflex", "fortitude", "will"].includes(c.stat));
/* the words of the sentence a power begins with, as they stand between the tags */
const swap = (html, re, to) => { const h = String(html), m = re.exec(h); return m ? h.slice(0, m.index) + to + h.slice(m.index + m[0].length) : null; };
const PART = String.raw`(?:[^.@]|@\w+\[[^\]]*\](?:\{[^}]*\})?)`;   /* anything within a sentence, links and all */
/** What comes with a Strike: "A creature hit by its jaws must ..." read as a power at the one it hit. names: the Strikes it goes with (its listed ones, or those its text names). Out as readArea, with power.when: "hit", "crit" (only a critical hit) or "harm" (only when damage came through); null when the text has no such sentence. */
export function readRider(item, owner = "") {
  let html = String(item.system.description?.value ?? "").replace(/’/g, "'").replace(/<p>\s*(?:<strong>)?\s*(?:@?Effect:|@UUID\[Compendium\.pf2e\.(?:bestiary|other)-effects)[\s\S]*?<\/p>/gi, " "); if (/@Template\[/.test(html) || /\bTrigger\b/.test(html)) return null; let when = "", t = null;
  const HIT = String.raw`(critically |)(hit|struck|damaged|bitten|stung) (?:by|with) ${PART}{3,80}?`, WHO = String.raw`(?:An? |Any |Each |The )(?:living |Large or smaller |Medium or smaller |Small or smaller |)?(?:creature|target|enemy|foe)`;
  const take = (re, crit, harm, to = "On a failure, the creature ") => { const m = re.exec(html); if (!m) return false; when = crit(m) ? "crit" : harm(m) ? "harm" : "hit"; t = html.slice(0, m.index) + to + html.slice(m.index + m[0].length); return true; };
  take(new RegExp(`${WHO}(?: that's| that is| who is)? ${HIT},? (?=must |is |becomes? |takes? |falls? |has |can't )`, "i"), m => !!m[1].trim(), m => /damaged/i.test(m[2]))
    || take(new RegExp(String.raw`(?:If|When|Whenever|Each time) (?:an? |the )?[\w' -]{2,40}? (critically hits|hits|damages|scores a critical hit|deals damage)(?: to)?${PART}{0,80}?, (?:the target|that creature|the creature|it|the foe) (?=must |is |becomes? |takes? |falls? |has )`, "i"), m => /critical/i.test(m[1]), m => /damage/i.test(m[1]))
    || take(new RegExp(String.raw`On a (critical hit|hit)(?: with ${PART}{3,40}?)?, (?:the target|the creature) (?=must |is |becomes? |takes? |falls? |has )`, "i"), m => /critical/i.test(m[1]), () => false)
    || take(new RegExp(String.raw`${WHO} that takes damage from ${PART}{3,60}? (?=must |is |becomes? |takes? |falls? )`, "i"), () => false, () => true);
  if (!t) return null; t = t.replace(/\bon a critical hit\b/gi, "on a critical failure");
  const saves = savesIn(t), links = damageLinks(t).map(l => damageParts(l)); if (saves.length > 1) return { verdict: "not", why: "more than one save", power: null }; const S = saves[0] ?? null; if (S && !S.dc) return { verdict: "not", why: "no DC in its text", power: null };
  t = t.replace(/On a failure, the creature must (succeed|attempt|make|roll)/i, "The creature must $1"); const at = links.findIndex(l => l && !l.every(p => p.pers)), r = readPowerOf(item, owner, { area: null, save: S && { stat: S.stat, basic: S.basic }, dc: S?.dc ?? 0, damaging: at >= 0, damageAt: Math.max(0, at) }, t); if (r.power) r.power.when = when; return r;
}
/** A power at one creature: { ...as readArea, power.type "one", power.range (feet; its reach when null), power.needs: "held" (only one it holds), "hit" (only the one its last action hit) or null }, or null when the text is no such thing. */
export function readOne(item, owner = "") {
  let html = String(item.system.description?.value ?? "").replace(/’/g, "'"); if (/@Template\[/.test(html)) return null; const text = readable(html, { marks: true }), saves = savesIn(html), asks = /\bRequirements?\b:? *([^\n]*)/.exec(text)?.[1] ?? ""; if (saves.length > 1 || /\bStage 1\b/.test(text)) return null;
  const held = /^[^.]*\b(?:Grabbed|Restrained|grabbing|restraining)\b[^.]*\.?\s*$/i.test(asks) && !/\b(?:last|previous|most recent) action\b|\band (?!restrain|grab)/i.test(asks), hit = /\bhits? (?:an? |the |its )?[^.]*\b(?:on|with) (?:its|their) (?:last|previous|most recent) action\b|\b(?:last|previous|most recent) action was (?:an? )?(?:successful )?[^.]*\bStrike\b[^.]*\bhit|\b(?:last|previous|most recent) action (?:this turn )?was a successful\b[^.]*\bStrike\b/i.test(asks) && !/\bor\b(?! more)|\band\b/i.test(asks.replace(/\b(?:claw|jaws|fist|foot|tail|wing|horn|talon|tentacle) or (?:claw|jaws|fist|foot|tail|wing|horn|talon|tentacle)\b/gi, ""));
  if (asks && !held && !hit) return { verdict: "not", why: `it has a requirement: ${asks.slice(0, 90)}`, power: null };
  const S = saves[0] ?? null, A0 = S ? savePower(html) : null, holds = held || !!A0 && A0.needs === "held" || /\b(?:creature|target)s? (?:(?:it|they) (?:has|have) )?(?:Grabbed|Restrained)(?: or Restrained)? (?:by|in)\b|\b(?:creature|target) (?:it|they) (?:has|have) (?:Grabbed|Restrained)\b/i.test(text); if (S && !A0 && !hit) return null; if (A0?.many) return { verdict: "not", why: "at several creatures", power: null }; if (A0?.needs === "other" && !hit) return { verdict: "not", why: "it depends on more than its text can tell here", power: null }; if (S && !S.dc) return { verdict: "not", why: "no DC in its text", power: null };
  const body = text.replace(/\bRequirements?\b[^\n]*/g, " "); if (!S && /\b(?:makes? (?:a|an|one|two)|Strides?|Steps?|attempts?|Demoraliz\w*|Feints?|heals?|regains?|Interacts?|ally|allies|willing|its next|their next attack|until)\b/i.test(body)) return null;
  const aimed = /\b(?:(?:an?|one|the|that) (?:\w+ ){0,2}(?:creature|target|enemy|foe)|the target)\b/i.test(body); if (!aimed) return null; const far = /\bwithin (\d+) feet\b/i.exec(body); if (!S && !far && !holds && !hit && !/\badjacent\b|\bwithin (?:its )?reach\b/i.test(body)) return null;
  const links = damageLinks(html).map(l => damageParts(l)), at = A0?.damageAt ?? links.findIndex(l => l && !l.every(p => p.pers)), dam = A0 ? A0.damaging && !!links[at] && !links[at].every(p => p.pers) : at >= 0; if (!S && !dam && !COND.test(text)) { COND.lastIndex = 0; return null; } COND.lastIndex = 0;
  let t = html.replace(/<p>\s*(?:<strong>)?\s*Requirements?[\s\S]*?<\/p>/gi, " ").replace(/<strong>\s*Effects?:?\s*<\/strong>:?/gi, " ").replace(/\bwithin \d+ feet\b/i, " ");
  if (!S) { t = t.replace(/\bon a critical hit\b/gi, "on a critical failure"); t = swap(t, new RegExp(String.raw`(?:The target|That creature|The creature(?: ${PART}{2,40}? hit)?|It|They) (?=takes? |becomes? |is |falls? )`), "On a failure, the creature ") ?? t; if (!/On a failure/.test(t)) t = t.replace(/, (?:making|causing) (?:the creature|the target|it) (?:to become )?/i, ". On a failure, the creature is "); }
  const r = readPowerOf(item, owner, { area: null, range: A0?.range ?? (far ? Number(far[1]) : null), save: S && { stat: S.stat, basic: S.basic }, dc: S?.dc ?? 0, damaging: dam, damageAt: Math.max(0, at), needs: hit ? "hit" : holds ? "held" : null }, t); if (r.power && hit) r.power.with = asks; return r;
}
/** An aura that asks a save of whoever enters it or begins its turn in it. Out as readArea, with power { size, first (only the first time), start (at the start of a turn too), known: "stench" or "fear" for the glossary's own two }; null when the text is no aura. */
export function readAura(item, owner = "") {
  const html = String(item.system.description?.value ?? "").replace(/’/g, "'"), text = readable(html, { marks: true }), traits = item.system.traits?.value ?? [], size = Number(/^\s*(?:Aura )?(\d+) feet\b/i.exec(text)?.[1] ?? 0), S = savesIn(html); if (!size) return null;
  const none = () => NONE(), one = (k, v, more = {}) => ({ ...none(), conds: [{ k, v, rounds: null, at: AT.MAKER, ...more }] }), base = { name: item.name, type: "emanation", size, range: null, cost: 0, parts: [], wait: null, shared: false, foesOnly: true, spares: null, traits, html };
  const key = /Glossary\.(Stench|FrightfulPresence)\]/.exec(html)?.[1]; if (key && S.length === 1 && S[0].dc) { const own = text.replace(/^[^⟨]*⟨check⟩/, "").trim(); const more = TELLS.test(own), v = more ? "part" : "played", why = more ? `not played: "${own.slice(0, 120)}"` : "a save for whoever enters it";
    if (key === "Stench") { const bad = one(C.SICKENED, 1); bad.conds.push({ k: C.SLOWED, v: 1, rounds: null, at: AT.MAKER, asLong: C.SICKENED }); return { verdict: v, why, power: { ...base, save: S[0].stat, dc: S[0].dc, res: [bad, one(C.SICKENED, 1), none(), none()], immune: 10, immuneTo: [2, 3], first: false, start: true, known: "stench" } }; }
    return { verdict: v, why, power: { ...base, save: S[0].stat, dc: S[0].dc, res: [one(C.FRIGHTENED, 4), one(C.FRIGHTENED, 2), one(C.FRIGHTENED, 1), none()], immune: 10, immuneTo: [0, 1, 2, 3], first: true, start: true, known: "fear" } }; }
  if (!/\b(?:enters?|entering)\b/i.test(text)) return null; if (S.length > 1) return { verdict: "not", why: "more than one save", power: null }; const start = /\b(?:starts?|begins?) (?:its|their|a) turns?\b/i.test(text), rest = text.replace(/^\s*(?:Aura )?\d+ feet\.?/i, "");
  let t = html.replace(/<p>\s*(?:<strong>)?\s*(?:Aura )?\d+ feet\.?\s*/i, "<p>"); const WHO = String.raw`(?:An? |Any |Each |All )(?:living |other |non-?[\w]+ )?(?:creatures?|enem(?:y|ies)|foes?)`, spares = areaSpares(t);
  const m = new RegExp(`${WHO} (?:that |who |entering |ending )${PART}{0,120}?(?=,? must |,? takes? )`, "i").exec(t); if (!m || !/enter/i.test(m[0])) return null; t = `${t.slice(0, m.index)}The creature${t.slice(m.index + m[0].length)}`; if (!S.length) t = t.replace(/The creature,? takes?/, "On a failure, the creature takes");
  const links = damageLinks(t).map(l => damageParts(l)), at = links.findIndex(l => l && !l.every(p => p.pers)), r = readPowerOf({ ...item, system: { ...item.system, actions: { value: 1 }, actionType: { value: "action" } } }, owner, { area: null, save: S[0] ? { stat: S[0].stat, basic: S[0].basic } : null, dc: S[0]?.dc ?? 0, damaging: at >= 0, damageAt: Math.max(0, at) }, t);
  if (!r.power) return r; r.power = { ...r.power, type: "emanation", size, range: null, cost: 0, foesOnly: true, spares, first: false, start, known: null, html }; if (!start && !/enters? (?:the|this) (?:aura|area|emanation)/i.test(rest)) { r.verdict = "part"; r.why = "not played: when it asks its save isn't clear"; } return r;
}
/** Whom a passive is good against, in words like "Bleeding creatures" or "creatures that are Frightened or Sickened": the codes the engine knows, or null when any of it can't be read. */
const WHOM = [["held", /\b(?:Grabbed|Restrained)\b(?: or \b(?:Grabbed|Restrained)\b)?(?: by (?:it|them|the [\w' -]+))?/gi], ["bleed", /\bbleeding\b|\b(?:taking|suffering|has|have) persistent bleed damage\b/gi], ["hard", /\bin difficult terrain(?: or (?:are )?in water(?: and lack a swim Speed)?)?/gi], ["unacted", /\b(?:On|During) the first round of combat,?|\bhaven't (?:yet )?(?:acted|taken a turn)(?: yet)?/gi], ["prone", /\bProne\b/gi], ["off", /\bOff-Guard\b/gi], ["prey", /\b(?:designated|hunted|its|their) prey\b/gi]];
function whom(s) { const out = []; let t = s; for (const [k, re] of WHOM) if (re.test(t)) { re.lastIndex = 0; out.push(k); t = t.replace(re, " "); } t = t.replace(COND, (all, a, v, b) => { const k = C_NAME.indexOf((a ?? b).toLowerCase()); out.push(k); return " "; }).replace(new RegExp(String.raw`\b(?:${VALUED})\b`, "gi"), a => { out.push(C_NAME.indexOf(a.toLowerCase())); return " "; });
  t = t.replace(/\bnon-\w+\b/gi, " ").replace(/\b(?:any|all|creatures?|targets?|foes?|enem(?:y|ies)|that|who|are|is|and|or|the|a|an|to|it|its|they|has|have|against|of|on|with|their|while)\b|[.,;]/gi, " ").trim(); return out.length && !t ? out : null; }
/** "Extra damage against some", "Off-Guard to it", "the first hit each round", "one creature as its prey": { verdict, why, off: [codes], more: [{ to (codes, any of them; null: anyone), n, d, flat, prec, type, once }], prey } or null when it says nothing of the kind. */
export function readVersus(item) {
  const text = readable(String(item.system.description?.value ?? "").replace(/’/g, "'"), { marks: true }), kind = item.system.actionType?.value ?? "passive", out = { off: [], more: [], prey: false }, why = []; if (/⟨check⟩|⟨area⟩|\bTrigger\b|\bRequirements?\b/.test(text)) return null; const links = damageLinks(String(item.system.description?.value ?? "")).map(l => damageParts(l)); let dn = 0;
  for (const raw of text.split(/\n|(?<=[.!?])\s+(?=[A-Z⟨])/)) { const s = raw.replace(/⟨damage⟩/g, () => { const l = links[dn++]; return l?.length === 1 ? `${l[0].n ? `${l[0].n}d${l[0].d}` : l[0].flat}${l[0].type === "untyped" ? "" : ` ${l[0].type}`}` : "?"; }).trim(); if (!s || /^@?Effect:/.test(s)) continue; let m;
    if (kind === "action" && /\bdesignates? (?:a single|one) creature\b/i.test(s)) { out.prey = true; continue; }
    if (out.prey && /\bPerception checks?\b|\bto Seek\b|^These effects last until\b/i.test(s) && !/damage/.test(s)) continue;
    if ((m = /^(.*?) (?:are|is) (?:also )?Off-Guard (?:to|against) (?:the [\w' -]+|it|them|its [\w' -]+)\.?$/i.exec(s))) { const w = whom(m[1]); if (w) { out.off.push(...w); continue; } }
    if ((m = /^The first time .{0,60}? hits? (.*?)(?: with (.*?))? in a round, (?:it|they|the [\w' -]+?) deals? (?:an? )?(?:additional |extra )?(\d+)d(\d+) (?:additional |extra )?(precision )?(?:(\w+) )?damage\.?$/i.exec(s))) { const w = /prey/i.test(m[1]) ? ["prey"] : /^(?:a |any )?(?:creature|target|foe)?$/i.test(m[1].trim()) ? null : undefined; if (w !== undefined) { out.more.push({ to: w, n: +m[3], d: +m[4], flat: 0, prec: !!m[5], type: m[6] ?? null, once: true, with: m[2] ?? "" }); continue; } }
    if ((m = /\+(\d+) (?:circumstance |status )?bonus to damage rolls against (.*?)\.?$/i.exec(s))) { const w = whom(m[2]); if (w) { out.more.push({ to: w, n: 0, d: 1, flat: +m[1], prec: false, type: null, once: false, with: "" }); continue; } }
    if ((m = /\bdeals? (?:an? )?(?:additional |extra )?(\d+)d(\d+) (?:additional |extra )?(precision )?(?:(\w+) )?damage (?:to|against) (.*?)\.?$/i.exec(s)) && !/\bwhen\b|\bif\b|\bnext\b|\bfirst\b/i.test(s)) { const w = whom(m[5]); if (w) { out.more.push({ to: w, n: +m[1], d: +m[2], flat: 0, prec: !!m[3], type: m[4] ?? null, once: false, with: "" }); continue; } }
    if (TELLS.test(s)) why.push(`"${s.slice(0, 120)}"`); }
  if (!out.off.length && !out.more.length || kind === "action" && !out.prey) return null; for (const q of out.more) if (q.type && !["additional", "extra"].includes(q.type)) q.mask = damageMask(q.type, []); return { verdict: why.length ? "part" : "played", why: why.length ? `not played: ${why.join(" ")}` : out.prey ? "an action that names its prey, and more damage to it" : "more damage to some, or some off-guard to it", ...out };
}
/** Can this power come up in the simulator's fights at all? The reason why not, or "". Only what hangs on something these maps and fights never have; what merely isn't played says so elsewhere. */
export function asideOf(item) {
  const text = readable(String(item.system.description?.value ?? ""), { marks: true }).replace(/’/g, "'"), name = item.name, key = /Glossary\.(\w+)\]/.exec(String(item.system.description?.value ?? ""))?.[1] ?? "";
  if (/^Buck$/i.test(name) || key === "Buck") return "nobody rides in these fights";
  if (key === "LightBlindness" || /^Light Blindness$/i.test(name) || /\bfull moon\b/i.test(text) || /\bsunlight\b/i.test(text) && !/\bStage 1\b|\bspell\b/.test(text)) return "these maps have no sunlight, moon or sudden bright light";
  if (/\b(?:ignores?|reduces? the DC of the flat check|doesn't impair)\b[^.]*\b(?:Concealed|Concealment|Hidden|vision)\b/i.test(text) && !/⟨damage⟩|\bStrikes?\b|\bcover\b/.test(text)) return "nothing hides anyone in these fights";
  if (/^Aquatic Ambush$/i.test(name) || /\bunderwater\b/i.test(text) || /\b(?:Swims?|swims) (?:twice|and|up to)\b/.test(text) && !/\b(?:Strides?|Climbs?|Fly|Flies)\b/.test(text)) return "there is no water in these maps";
  if (/\bon a ship\b|\bin their establishment\b|\btrespassing on the territory\b/i.test(text)) return "it hangs on a place these maps aren't";
  if (/\brests? in its coffin\b|\bSubsist downtime\b|\bread lips\b|\bskill check using a skill in which\b|\bwhen attempting to Balance\b|\bsees? through (?:its|their|the) disguise\b|\bmaintain an ongoing Illusory Disguise\b/i.test(text)) return "it matters outside a fight";
  return "";
}
/** An affliction ("Afflictions"): { verdict, why, ill: { name, kinds (its traits), save, dc, onset, most (rounds, or 0: longer than a fight), virulent, stages: [{ parts, conds, rounds (to the next save; 0: longer than a fight) }] } }, or null when the text holds none. */
export function readIll(item) {
  const html = String(item.system.description?.value ?? "").replace(/’/g, "'"), text = readable(html, { marks: true }); if (!/\bStage 1\b/.test(text) || !/\bSaving Throws?\b/.test(text)) return null; const S = savesIn(html)[0], traits = item.system.traits?.value ?? [], why = [], links = damageLinks(html).map(l => damageParts(l)); let dn = 0; if (!S?.dc) return { verdict: "not", why: "no DC in its text", ill: null };
  const span = s => { const m = /^(?:(\d+)d(\d+)|(\d+)) (round|minute|hour|day|week|month|year)s?$/i.exec(s.trim()); return !m ? -1 : /round/i.test(m[4]) && m[3] ? +m[3] : /minute/i.test(m[4]) && m[3] && +m[3] <= 3 ? 10 * m[3] : 0; };   /* 0: longer than any fight here */
  const most = /\bMaximum Duration:? ([\w ]+?)[;.]?\s*(?=\n|Stage|Onset|$)/i.exec(text), onset = /\bOnset:? ([\w ]+?)[;.]?\s*(?=\n|Stage|Maximum|$)/i.exec(text), first = text.search(/\bSaving Throws?\b/), stages = [];
  const lead = text.slice(0, first), note = s => { const c = flat(s); if (c) why.push(`"${c.length > 150 ? `${c.slice(0, 149)}…` : c}"`); }; let fixed = false;
  for (const s of lead.split(/(?<=[.!?])\s+|\n/)) { if (/\b(?:don't improve on their own|can't end or be reduced)\b.*\buntil\b.*\bcured\b/i.test(s)) { fixed = true; continue; } if (/\bcan(?:'t|not) heal damage it takes from\b|\bstill eat and drink\b/i.test(s) || !TELLS.test(s.replace(/⟨[^⟩]*⟩|\((?:disease|poison|curse)[^)]*\)/g, " ").replace(/\b(?:affected|exposed|disease|curse|afflicted)\b/gi, " "))) continue; if (new RegExp(`\\b${String(traits.includes("disease") ? "disease" : "x")}\\b`, "i").test(s) && /\bimmune to\b/i.test(s)) continue; note(s); }
  for (const _ of lead.matchAll(/⟨damage⟩/g)) dn++;
  const body = text.slice(first); let after = "";
  for (const m of body.matchAll(/\bStage (\d+)\b:? ([\s\S]*?)(?=\bStage \d+\b|$)/g)) { let [own, ...rest] = m[2].split("\n"); if (/^\s*$/.test(own)) own = rest.shift() ?? ""; if (rest.join("").trim()) after += ` ${rest.join(" ")}`; const ends = /\(((?:\d+d\d+|\d+) (?:round|minute|hour|day|week|month|year)s?)\)\s*[;.,]*\s*$/i.exec(own.trim()), st = { parts: [], conds: [], pers: [], rounds: ends ? span(ends[1]) : /\bdead\b|\bpermanent/i.test(own) ? 0 : -1, left: "" };
    let t = own.replace(ends?.[0] ?? "", " "); t = t.replace(/⟨damage⟩/g, () => { const l = links[dn++]; if (!l) st.left += " damage?"; else for (const p of l) (p.pers ? st.pers : st.parts).push(p); return " "; }).replace(/\b(\d+)d(\d+)([+-]\d+)? (\w+)(?: damage)?/g, (all, n, d, f, type) => { const l = damageParts(`${n}d${d}${f ?? ""}[${type}]`); if (!l) return all; st.parts.push(...l); return " "; });
    const e = effects(t); if (e.prone || e.push) st.left += " moved"; for (const c of e.conds) st.conds.push({ k: c.k, v: c.v, ...(c.rounds ? { rounds: c.rounds, at: c.at } : {}) }); const over = e.left.replace(/\bcarrier\b(?: with no ill effects?)?|\bno (?:ill )?effects?\b|\bas stage \d\b/gi, " "); if (/\bas stage \d\b/i.test(e.left) || TELLS.test(over) || /\bdead\b|\bdoomed\b/i.test(over) && stages.length < 3) st.left += ` ${flat(over) || "as another stage"}`;
    if (st.rounds < 0) { st.rounds = stages.at(-1)?.rounds ?? 1; } if (st.left) st.bad = flat(st.left); delete st.left; stages.push(st); }
  if (!stages.length) return null; for (const s of after.split(/(?<=[.!?])\s+/)) if (TELLS.test(s)) note(s);
  const late = !!onset && span(onset[1]) === 0; if (onset && span(onset[1]) > 0) why.push("its onset"); /* how far a fight can bring it: two stages at the first save, and on only while the saves come within the fight */
  let far = late ? 0 : 2; if (!late) while (far < stages.length && stages.slice(0, far).some(s => s.rounds > 0)) far++; stages.slice(0, far).forEach((s, k) => { if (s.bad) why.push(`"stage ${k + 1}: ${s.bad.slice(0, 90)}"`); });
  return { verdict: why.length ? "part" : "played", why: why.length ? `not played: ${why.join(" ")}` : "an affliction with its stages", ill: { name: item.name, kinds: traits, save: S.stat, dc: S.dc, onset: late, most: most ? Math.max(0, span(most[1])) : 0, virulent: traits.includes("virulent"), fixed, stages } };
}
/** The same for a creature in its own coils: "Constrict", its damage and the basic Fortitude save. */
export function readConstrict(item) {
  const html = String(item.system.description?.value ?? ""), dc = Number(/@Check\[fortitude\|dc:(\d+)\|basic(?:\|[^\]]*)?\]/.exec(html)?.[1]), parts = damageParts(damageLinks(html)[0] ?? ""); if (!dc || !parts) return null;
  return { name: item.name, dc, parts, cost: Number(item.system.actions?.value) || 1, html };
}
const worked = e => { const v = Function("floor", "ceil", `"use strict";return (${e})`)(Math.floor, Math.ceil); return Number.isFinite(v) ? String(Math.floor(v)) : e; };   /* only digits, signs and brackets get here */
/** A spell as a power (spells.mjs has worked out its damage, save, area, range and rank). The spell's own fields say how much and whom; its text says what else. Out as readArea; for a spell attack `res[0]` is a critical hit, `res[1]` a hit. */
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 };
/* a few very common spells one of whose sentences no rule here can take in: said again so that it can, with nothing lost (or what is lost named in spells.mjs) */
const REWORD = {
  "electric-arc": t => t.replace(/An arc of lightning leaps[^.]*\./, " "), "lightning-bolt": t => t.replace(/strikes outward/, "goes outward"), ignition: t => t.replace(/ If the target is within your melee reach[^.]*\./, " ").replace(/<strong>Critical Success<\/strong>[^<]*/, "<strong>Critical Success</strong> The target takes double damage and @Damage[(@item.rank)d4[persistent,fire]] damage."),
  "telekinetic-projectile": t => t.replace(/You hurl a loose[^.]*\./, " ").replace(/If you hit, you deal[^.]*\./, " ").replace(/No specific traits[^.]*\./, " ").replace(/You deal (double|full) damage/g, "The target takes $1 damage"),
  "tangle-vine": (t, rank) => t.replace(/gains the (.*?) condition and takes/, "is $1 and takes").replace(/ It can attempt to (?:Escape|@UUID)[\s\S]*? to remove [^.]*\./g, " ").replace(/for 1 round/g, rank >= 4 ? "for 1 minute" : rank >= 2 ? "for 2 rounds" : "for 1 round"),
  "revealing-light": t => t.replace(/You choose the appearance[^.]*\.|A creature affected by[\s\S]*?no longer concealed\./g, " ").replace(/The light affects the creature for/g, "The creature is Dazzled for") };
export function readSpellPower({ name, slug, rank, sys, parts, save, dc, area, range, touch, target, attack }) {
  const not = why => ({ verdict: "not", why, power: null }), html = String(sys.description?.value ?? "").replace(/’/g, "'").replace(/(?:<hr ?\/?>\s*)?<p>\s*<strong>\s*Heightened[\s\S]*$/i, " ").replace(/<p>\s*(?:<strong>)?\s*(?:@?Effect:|@UUID\[Compendium\.pf2e\.(?:spell|other)-effects)[\s\S]*?<\/p>/gi, " ");
  if (area && (area.type === "burst" && range == null || !["burst", "cone", "line", "emanation"].includes(area.type))) return not("its area isn't one the simulator can place"); let many = 1, living = /\bliving\b/.test(target); for (const h of String(sys.description?.value ?? "").matchAll(/Heightened \((\d+)\w\w\)<\/strong>[^<]*?\btarget up to (\w+) (?:\w+ )?creatures/gi)) if (rank >= +h[1]) many = Number(h[2]) || NUM[h[2].toLowerCase()] || 1;
  if (!area) { const m = /^(?:(?:up to )?(\d+)|one|1) (?:or (\d+) )?(?:(?:living|enemy|hostile) )?(?:creatures?|targets?|enem(?:y|ies)|foes?)(?: or unattended object)?$/i.exec(target.trim()); if (!m) return not(`its target: ${target || "none given"}`); many = Math.max(many, Number(m[2] ?? m[1] ?? 1)); if (range == null && !touch) return not("no range in its data"); }
  const D = parts.filter(p => p.n || p.flat), link = D.length ? `<p>@Damage[${D.map(p => `(${p.n ? `${p.n}d${p.d}` : ""}${p.flat ? `${p.n && p.flat > 0 ? "+" : ""}${p.flat}` : ""})[${p.pers && p.type !== "bleed" ? "persistent," : ""}${p.type}]`).join(",")}]</p>` : "";
  let t = (REWORD[slug]?.(html, rank) ?? html).replace(/@UUID\[Compendium\.pf2e\.(?:spell|other)-effects[^\]]*\](?:\{[^}]*\})?/g, " ").replace(/@Damage\[((?:[^\[\]]|\[[^\]]*\])*)\](?:\{[^}]*\})?/g, (all, l) => `@Damage[${l.replace(/@item\.(?:rank|level)/g, rank).replace(/\((?:[\d\s+*/()-]|floor|ceil)+\)|(?:floor|ceil)\([\d\s+*/()-]+\)/g, worked)}]`).replace(/\bknocked back\b/g, "pushed").replace(/ \(double damage on a critical hit\)/g, "")
    .replace(/[.;,] on a critical failure, (?:the (?:target|creature)|it|they)\b/gi, ". A creature that critically fails");
  /* damage of the two kinds in one sentence, and rows that say "full", "half" and "no persistent" */
  const last = /<strong>\s*Critical Success/i.test(t) && parts.length ? /(?:and|plus) @Damage\[((?:[^\[\]]|\[[^\]]*\])*)\] damage/.exec(t.split(/<strong>\s*Critical Success/i)[0]) : null, burns = last && damageParts(last[1]); if (burns?.every(p => p.pers)) { const twice = `@Damage[${burns.map(p => `(${p.n ? `${2 * p.n}d${p.d}` : ""}${p.flat ? `${p.n ? "+" : ""}${2 * p.flat}` : ""})[${p.type === "bleed" ? "bleed" : `persistent,${p.type}`}]`).join(",")}]`, own = `@Damage[${last[1]}]`;
    t = t.replace(last[0], " ").replace(/(?:,? (?:and|but)) no persistent(?: \w+)? damage/gi, "").replace(/\b(half|full|double) (?:the )?(?:initial )?\w* ?damage\b(?! and (?:full |double )?persistent)/gi, (all, w) => /full/i.test(w) ? `full damage and takes ${own} damage` : /double/i.test(w) ? `double damage and takes ${twice} damage` : `${w} damage`).replace(/\b(half|full|double)( (?:\w+ )?damage| initial) and (full |double )?persistent(?: \w+)? damage/gi, (all, w, _, p) => `${w} damage and takes ${/double/i.test(p ?? "") ? twice : own} damage`); }
  t = t.replace(/<strong>\s*(?:Critical (?:Success|Failure)|Success|Failure)\s*<\/strong>/gi, m => m.replace(/:/g, "")).replace(/\byour\b(?= next turns?\b)/gi, "the caster's").replace(/\b(?:taking|takes?|deal(?:s|ing)?|for) (?:an? )?(?:additional )?\d+d\d+(?:\s*[+-]\s*\d+)?(?: (?!damage)\w+)?(?: damage)?(?:,? (?:and|plus) \d+d\d+(?: \w+)? damage)?/gi, "is hurt");
  t = t.replace(/\bis hurt,? dealing\b/g, "is hurt"); const check = save ? `@Check[${save.statistic}|dc:${dc}${save.basic ? "|basic" : ""}]` : ""; if (save) t = t.replace(/\b(?:basic )?(?:Fortitude|Reflex|Will) (?=saves?\b|saving throws?\b)/gi, `${check} `);
  t = t.replace(/\b(full|double|half) damage(,? and|,? plus) (?=@Damage)/gi, "$1 damage and takes "); if (attack) t = t.replace(/\b(?:Make|Attempt) a (?:ranged |melee )?spell attack(?: roll)?(?: against (?:the|your) target(?:'s AC)?)?(?:, is hurt on a hit)?\./g, " ").replace(/<strong>\s*Critical Success\s*<\/strong>/i, "<strong>Critical Failure</strong>").replace(/<strong>\s*Success\s*<\/strong>/i, "<strong>Failure</strong>").replace(/<strong>\s*(?:Critical )?Failure\s*<\/strong>(?=[^<]*(?:miss|unaffected|no effect))/gi, "").replace(/\bon a critical (?:hit|success)\b/gi, "on a critical failure").replace(/\bOn a (?:hit|success), the target\b|\bIf you hit, the target\b|\bIf (?:the|your) (?:spell )?attack (?:hits|succeeds), the target\b/g, "On a failure, the target").replace(/\bIf (?:you critically succeed|you critically hit|the (?:spell )?attack (?:roll )?is a critical (?:hit|success)|you succeed critically), the target\b/gi, "A creature that critically fails");
  t = t.replace(/\bIf the (?:target|creature) critically fails(?: (?:its|the|this) sav\w+(?: throw)?)?,? (?:the target|the creature|it|they)\b/gi, "A creature that critically fails").replace(/\bIf the (?:target|creature) fails(?: (?:its|the|this) sav\w+(?: throw)?)?,? (?:the target|the creature|it|they)\b/gi, "A creature that fails").replace(/\b(?:target|creature) (?:also )?takes persistent/gi, "$&").replace(/\bThe (?:effects?|results?) (?:depends?|is|are) (?:on|determined by)[^.]*\./gi, " ");
  const long = /^(\d+) (round|minute)s?$/.exec(String(sys.duration?.value ?? "").trim()), next = /^until the (start|end) of your next turn$/.exec(String(sys.duration?.value ?? "").trim()); lasts = long ? { rounds: { n: 0, d: 1, flat: long[1] * (long[2] === "minute" ? 10 : 1) }, at: AT.MAKER } : next?.[1] === "start" ? { rounds: { n: 0, d: 1, flat: 1 }, at: AT.MAKER } : /end of the target's next turn/.test(sys.duration?.value ?? "") ? { rounds: { n: 0, d: 1, flat: 1 }, at: AT.OWN_END } : null;
  const item = { name, system: { traits: { value: sys.traits?.value ?? [] }, actions: { value: Number(sys.time?.value) || 2 }, actionType: { value: "action" }, description: { value: link + t } } }; let r;
  try { r = readPowerOf(item, "", { area: area && { type: area.type, size: area.size }, range: touch ? 5 : range, save: save ? { stat: save.statistic, basic: !!save.basic } : null, dc, damaging: D.length > 0, damageAt: 0, spell: true, spares: areaSpares(html) }, link + t); } finally { lasts = null; }
  if (r.power) { r.power.many = many; if (living) r.power.living = true; if (/\ballies\b.*\bnot\b|\benem(?:y|ies)\b/i.test(target)) r.power.foesOnly = true; } return r;
}
