/* Reads an area power out of a stat block's own text and links: which squares, which save, what each degree of it does, and how long until it can be used again. By rule, never by a
   creature's name. The module's own readers do the first half (`abilityArea`, `abilityWait`, `areaSpares`); what they leave to the GM is read here, sentence by sentence. EVERY SENTENCE HAS TO BE
   ACCOUNTED FOR: what is known is taken out of it, and if what is left still says anything a rule could hang on (a number, a condition, "until", "instead" ...) the power is only "part" played and
   the sentence is given as the reason. So a wording nobody thought of lowers the verdict; it never raises it. */
import { abilityArea } from "../../scripts/area.mjs";
import { abilityWait, readable } from "../../scripts/wording.mjs";
import { damageMask } from "./rules.mjs";

/** The conditions the simulator plays, by number, and their words. The first six are status penalties. */
export const C = { FRIGHTENED: 0, SICKENED: 1, CLUMSY: 2, ENFEEBLED: 3, STUPEFIED: 4, DRAINED: 5, SLOWED: 6, STUNNED: 7, OFFGUARD: 8, IMMOBILIZED: 9, FLEEING: 10 };
export const C_NAME = ["frightened", "sickened", "clumsy", "enfeebled", "stupefied", "drained", "slowed", "stunned", "off-guard", "immobilized", "fleeing"];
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

const VALUED = "Frightened|Sickened|Clumsy|Enfeebled|Stupefied|Drained|Slowed|Stunned", BARE = "Off-Guard|Immobilized|Fleeing";
const COND = new RegExp(String.raw`\b(?:(${VALUED}) (\d)|(${BARE}))\b`, "gi");
const SPAN = String.raw`for (?:(\d+)d(\d+)|(\d+)) (round|minute)s?`, UNTIL = String.raw`until the end of (?:its|their) next turn|until (?:the (?:start|beginning) of )?(?:its|their) next turn|until the (?:start|beginning) of the [\w' -]+?'s next turn`;
/* what a text gives: { conds: [{ k, v, rounds: { n, d, flat }, at }], prone, push, pers: [link], left: what nothing here has read } */
function effects(text) {
  const out = { conds: [], prone: false, push: 0, pers: [], noEnd: [] }; let s = text;
  const times = []; s = s.replace(new RegExp(String.raw`\b(?:${SPAN}|${UNTIL})\b`, "gi"), (all, n, d, flat, unit, at) => {
    times.push({ at, rounds: unit ? n ? { n: +n * (unit === "minute" ? 10 : 1), d: +d, flat: 0 } : { n: 0, d: 1, flat: +flat * (unit.toLowerCase() === "minute" ? 10 : 1) } : { n: 0, d: 1, flat: 1 }, how: unit ? AT.MAKER : /end of/i.test(all) ? AT.OWN_END : /until the (?:start|beginning) of the/i.test(all) ? AT.MAKER : AT.OWN_START }); return " ".repeat(all.length); });
  s = s.replace(COND, (all, a, v, b, at) => { const k = C_NAME.indexOf((a ?? b).toLowerCase()), t = times.find(x => x.at > at) ?? null, one = { k, v: Number(v ?? 1), rounds: null, at: AT.MAKER };
    if (!NATURAL.has(k)) { if (t) { one.rounds = t.rounds; one.at = t.how; t.used = true; } else out.noEnd.push(all); } out.conds.push(one); return " ".repeat(all.length); });
  if (times.some(t => !t.used)) out.span = times.find(t => !t.used);   /* a length with nothing to hang it on: "but for 1 minute" */
  s = s.replace(/\bpushed (?:back |away )?(\d+) feet\b/gi, (_, n) => { out.push = +n; return " "; }).replace(/\b(?:knocked |falls? |fall |lands? )?prone\b/gi, () => { out.prone = true; return " "; });
  s = s.replace(/\btakes? ⟨dmg:(\w)⟩(?: \w+){0,3}?(?: damage)?/gi, (_, k) => { out.pers.push(k.charCodeAt(0) - 97); return " "; });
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
  const html = String(item.system.description?.value ?? ""), A = abilityArea(html); if (!A) return null;
  const traits = item.system.traits?.value ?? [], not = why => ({ verdict: "not", why, power: null }), cost = Number(item.system.actions?.value) || 0;
  let dn = 0; const text = readable(html, { marks: true }).replace(/⟨damage⟩/g, () => `⟨dmg:${String.fromCharCode(97 + dn++)}⟩`).replace(/(\w)’(\w)/g, "$1'$2"), links = damageLinks(html).map(l => damageParts(l));
  if (/\bTrigger\b/.test(text)) return not("it waits for a trigger"); if (/\bRequirements?\b/.test(text)) return not(`it has a requirement: ${/Requirements?:? ([^\n]*)/.exec(text)?.[1].slice(0, 90) ?? ""}`);
  if (A.byActions || A.shrunk) return not("a troop's attack"); if (A.later) return not("its save comes later, or again, as creatures enter or stay"); if (!A.dc) return not("no DC in its text"); if (A.area.type === "burst" && A.range == null) return not("a burst with no range in its text");
  if (/\b(?:Strides?|Flies|Leaps?|jumps?|Burrows?|Swims?|makes? (?:a|an|one|two|three)\b[^.]*\bStrikes?|Strikes (?:an?|one|with)|the Strike hits)\b/.test(text)) return not("it moves or Strikes in the same action"); if (/\bone of the following\b|<ol>|<ul>|<table/i.test(html)) return not("its effect is chosen or rolled from a list");
  if (/\bafter (?:\d+|an?|one) (?:round|minute|hour)s?\b/.test(text)) return not("it happens later, not as it is used");
  if (item.system.actionType?.value === "free" && !cost) return not("a free action whose time its text doesn't say");
  const own = new Set(String(owner).toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2)), loose = [], why = [], used = new Set(A.damaging ? [A.damageAt] : []), res = [NONE(), NONE(), NONE(), NONE()], rows = [null, null, null, null], body = [];
  if (A.save.basic) [2, 1, .5, 0].forEach((m, k) => { res[k].mult = m; });
  let immune = 0, immuneTo = [], shared = false, said = A.save.basic || !A.damaging;
  /* "temporarily immune for 1 minute": taken out of a sentence wherever it stands. on: the degrees it goes with */
  const immunity = (s, on) => s.replace(/(?:Regardless of (?:the|a) (?:results?|outcome)(?: of [\w' ]+?)?, |Once a creature attempts this save, |On a success, |(?:,| and|,? after which) ?)*(?:affected |(?:the|each|an?|all) )*(?:creatures?|enem(?:y|ies)|it(?:'s| is)|they(?:'re| are)|is|are)?(?: (?:is|are))?(?: then)? ?(?:temporarily )?immune(?: to ((?:(?!\bfor\b)[^.])*?))? for (\d+) (minute|hour)s?/i, (all, to, n, unit) => {
    if (to && /\bbeing\b/i.test(to)) return all; if (to && !/^(?:further |all |this |the |its )/i.test(to) && !to.toLowerCase().includes(String(item.name).toLowerCase().replace(/s$/, ""))) return all; immune = Math.max(immune, +n * (unit === "hour" ? 600 : 10)); for (const d of on ?? (/On a success/i.test(all) ? [2, 3] : [0, 1, 2, 3])) if (!immuneTo.includes(d)) immuneTo.push(d); if (/^all /i.test(to ?? "")) shared = true; return " "; });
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
    const me = /^(?:The |It |They )([\w-]+)?/.exec(s), self = me && (/^(?:It|They)\b/.test(s) || own.has((me[1] ?? "").toLowerCase()));
    if (self && !/⟨check⟩|⟨area⟩/.test(s) && (new RegExp(COND.source, "i").test(s) || /\b(?:blinded|dazzled|fatigued|deafened|stunned|unconscious)\b/i.test(s) || /\b(?:takes?|loses?) ⟨?dmg|\btakes? ⟨dmg/.test(s))) return not(`it costs the creature itself something: ${flat(whole).slice(0, 90)}`);
    let m;
    if ((m = /^(?:(?:An? |Each |Any )?(?:creatures?|enem(?:y|ies)|targets?)|Those) (?:that|who) (critically )?fails?(?: (?:its|their|the|this) (?:saves?|saving throws?))?,? (.*)$/i.exec(s))) {
      let t = m[2]; if (m[1]) { const e = effects(t); give(0, e, whole); if (TELLS.test(e.left.replace(/\balso\b/gi, ""))) blame(whole); continue; }
      const e = onFail(t, whole); if (TELLS.test(e.left.replace(/\balso\b/gi, "")) || e.span) blame(whole); continue; }
    if ((m = /^On a failure, (?:a|the|each) (?:creature|enemy) (.*)$/i.exec(s))) { const e = onFail(m[1], whole); if (TELLS.test(e.left)) blame(whole); continue; }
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
  if (!wait && (/\b(?:throws?|tosses|hurls?|lobs?|launch(?:es)?) (?:an?|one|its|their) /i.test(text) || traits.some(t => ["consumable", "alchemical", "bomb", "thrown"].includes(t)))) why.push("no limit stated");
  const more = why.length ? [...new Set(why)] : [];
  return { verdict: more.length ? "part" : "played", why: more.length ? `not played: ${more.join(" ")}` : "an area, a save and what each result does",
    power: { name: item.name, type: A.area.type, size: A.area.size, range: A.area.type === "burst" ? A.range ?? null : null, save: A.save.stat, dc: A.dc, cost: cost || 1, parts, res, wait, immune, immuneTo, shared, foesOnly: !!A.spares?.foes, spares: A.spares ?? null, traits, html } };
}
/** The same for a creature in its own coils: "Constrict", its damage and the basic Fortitude save. */
export function readConstrict(item) {
  const html = String(item.system.description?.value ?? ""), dc = Number(/@Check\[fortitude\|dc:(\d+)\|basic(?:\|[^\]]*)?\]/.exec(html)?.[1]), parts = damageParts(damageLinks(html)[0] ?? ""); if (!dc || !parts) return null;
  return { name: item.name, dc, parts, cost: Number(item.system.actions?.value) || 1, html };
}
