/* How PF2e's own books and data word a creature's abilities and spells, read as facts (0.67.0, the bug check of 2026-12-22). Every reader here was run
   over every creature and spell of PF2e 8.7.2 (6,570 creatures, 32,493 abilities, 1,862 spells); the wordings it learned from are kept, one of each
   kind, in tools/test/wordings.json, so a new reader is tested on real text. Pure: no Foundry globals. */

const LINK = String.raw`\[((?:[^\[\]]|\[[^\]]*\])*)\]`;
/** Ability HTML as plain words for reading: every link becomes its label, a bare inline roll its formula, an unlabelled link nothing but its last word.
    A save or area link stays as a marker (⟨check⟩, ⟨area⟩, ⟨damage⟩), so a reader can tell where it stood. */
export function readable(html, { marks = false } = {}) {
  let s = String(html ?? "").replace(/<\/(p|li|h\d|div|section)>|<br\s*\/?>|<hr\s*\/?>/gi, " \n ");
  s = s.replace(/\[\[[^\]]*\]\]\{([^}]*)\}/g, "$1").replace(/\[\[\/\w+\s+([^\]#\s]+)[^\]]*\]\]/g, "$1");
  if (marks) s = s.replace(new RegExp(`@(Check|Template|Damage)${LINK}(?:\\{[^}]*\\})?`, "g"), (_, k) => ({ Check: "⟨check⟩", Template: "⟨area⟩", Damage: "⟨damage⟩" })[k]);
  s = s.replace(new RegExp(`@\\w+${LINK}\\{([^}]*)\\}`, "g"), "$2").replace(new RegExp(`@UUID${LINK}`, "g"), (_, a) => a.split(".").pop()).replace(new RegExp(`@(?:Localize|Embed)${LINK}`, "g"), "");
  s = s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/[’‘]/g, "'").replace(/&#0?39;|&rsquo;/g, "'").replace(/&amp;/g, "&");
  return s.replace(/[ \t]+/g, " ").replace(/ *\n[ \n]*/g, "\n").trim();
}
const sentences = text => text.split(/\n|(?<=[.!?])\s+(?=[A-Z⟨"'])/).map(x => x.trim()).filter(Boolean);
const plainName = name => String(name ?? "").replace(/\([^)]*\)/g, "").replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();

const UNIT = { round: 1, turn: 1, minute: 10, hour: 600, day: 14400 };
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 };
/** How long an ability is out of use after it is used: { dice } (a formula in rounds, "1d4" or "3", with `times` for a unit longer than a round), or
    null when its text gives no wait the module can count ("until it wears a new disguise" stays the thinker's to read). Every wording PF2e's creatures
    use: "can't use X again for 1d4 rounds", "can't Wail again for", "can't use X for", "can't do so again for", "can't be used again for", "once every
    1d4 rounds", "until the end of its next turn". A wait on somebody else ("the target can't use reactions for 1 round") isn't one. frequency: true
    when PF2e tracks its uses itself; else a "Frequency once per round" that is only in the text counts as a wait of that long. others: the names of the
    creature's other abilities; when the words name one of them ("can't use Consume Light again"), the wait is that one's: `on` lists them, and own is
    false unless the words name this ability too. */
export function abilityWait(html, name = "", { frequency = false, others = [] } = {}) {
  const own = plainName(name), last = own.split(" ").at(-1) ?? "", amount = String.raw`(?:another )?(\d+d\d+|\d+|an?|one|two|three|four|five|ten) (round|minute|hour|day)s?`;
  const mine = phrase => { const p = ` ${plainName(phrase)} `;
    if (/ be (?:affected|targeted|healed|subject)|same (?:creature|target)| reactions? | hostile | speak | fly | heal | gain | regain /.test(p)) return false;
    return (own && p.includes(` ${own} `)) || / (?:again|this ability|this action|do so|another|its breath|breath weapon|be used) /.test(p) || (last.length > 4 && p.includes(` ${last} `)); };
  const kin = others.map(plainName).filter(n => n.length > 3 && n !== own).sort((a, b) => b.length - a.length);
  const whose = (phrase, wait) => { let p = ` ${plainName(phrase)} `; const mineToo = own && p.includes(` ${own} `); if (mineToo) p = p.replaceAll(` ${own} `, "  ");
    const on = kin.filter(n => { if (!p.includes(` ${n} `)) return false; p = p.replaceAll(` ${n} `, "  "); return true; }); return on.length ? { ...wait, on, ...(mineToo ? {} : { own: false }) } : wait; };
  for (const s of sentences(readable(html))) {
    /* what a failed save does to its target opens with the degree: never the ability's own wait */
    if (/^(?:Critical )?(?:Success|Failure)\b/.test(s)) continue;
    const long = new RegExp(String.raw`\b(?:can't|cannot|can not)\b([^.;]{0,100}?)\bfor (?:the next )?${amount}\b`, "i").exec(s);
    if (long && mine(long[1])) return whose(long[1], waitOf(long[2], long[3]));
    const must = new RegExp(String.raw`\bmust wait ${amount}\b`, "i").exec(s); if (must && !/^If\b/.test(s)) return waitOf(must[1], must[2]);
    const every = new RegExp(String.raw`\b(?:only )?once every ${amount}\b`, "i").exec(s); if (every) return waitOf(every[1], every[2]);
    const turn = /\b(?:can't|cannot)\b([^.;]{0,100}?)\buntil (?:(?:the )?(start|beginning|end) of )?(?:its|their|his|her) next turn/i.exec(s);
    if (turn && mine(turn[1])) return whose(turn[1], { dice: turn[2]?.toLowerCase() === "end" ? "2" : "1", times: 1 });
    if (!frequency) { const f = /\bFrequency:? (?:only )?once (?:per|every|an?|each) (?:(\d+|one|ten) )?(turn|round|minute|hour|day)s?\b/i.exec(s) ?? /\bcan (?:use|take) (?:this (?:ability|action)|it) only once (?:per|a|each) (?:(\d+) )?(turn|round|minute|hour|day)s?\b/i.exec(s);
      if (f) return waitOf(f[1] ?? "1", f[2]); }
  }
  /* 0.76.0: limits said by what it gives or needs. "A chupacabra can't Suck Blood again while it is quickened in this way": as long as the text says that lasts;
     "until it spends at least an hour feeding", "loses their glow for 24 hours; during this time they can't use Dazzling Burst again": out for that long */
  const t = readable(html).replace(/\s+/g, " "), said = re => { const m = re.exec(t); return m && mine(m[1]) ? m : null; };
  if (said(/\b(?:can't|cannot) ([^.;]{1,60}?) again while (?:it|they|he|she) (?:is|are) \w+ in this way\b/i)) { const m = new RegExp(String.raw`\bfor ${amount}\b`, "i").exec(t); if (m) return waitOf(m[1], m[2]); }
  const until = said(new RegExp(String.raw`\b(?:can't|cannot) ([^.;]{1,60}?) again until [^.;]*?\b(\d+|an?|one) (hour|day)s?\b`, "i")); if (until) return waitOf(until[2], until[3]);
  const during = new RegExp(String.raw`\bfor ${amount}; during this time (?:it|they|he|she) (?:can't|cannot) ([^.;]{1,60}?) again\b`, "i").exec(t); if (during && mine(during[3])) return waitOf(during[1], during[2]);
  return null;
}
const waitOf = (n, unit) => { const k = String(n).toLowerCase(), times = UNIT[unit.toLowerCase()] ?? 1; return { dice: String(NUMBER[k] ?? k), times }; };
/** What a critical hit with a Strike gives back (a dragon's Draconic Momentum: "recharges its Breath Weapon whenever it scores a critical hit with a
    Strike"), of `abilities` (names): { names, choice: its sentence when the text offers something else instead ("either recharge ... or regain a spell
    slot"), unsure: its sentence when it names none of them }. Null when the text says no such thing. */
export function critRecharges(html, abilities = []) {
  const s = sentences(readable(html)).find(x => /\brecharges?\b/i.test(x) && /\bscores? a critical (?:hit|success)\b|\bgets? a critical success\b|\bcritically hits?\b/i.test(x) && /\bstrike/i.test(x)); if (!s) return null;
  const p = ` ${plainName(s)} `; let names = abilities.filter(n => p.includes(` ${plainName(n)} `));
  /* a dragon whose "Breath Weapon" goes by a name of its own (Brine Breath; Pyroclastic Breath called Pyroclastic Blast): the one ability that shares a word */
  if (!names.length) { const near = abilities.filter(n => plainName(n).split(" ").some(w => w.length > 5 && p.includes(` ${w} `)) || (/ breath /.test(p) && / breath /.test(` ${plainName(n)} `))); if (near.length === 1) names = near; }
  return { names, ...(names.length && /\beither\b/i.test(s) ? { choice: s } : {}), ...(names.length ? {} : { unsure: s }) };
}
/** A wait that outlasts any fight (an hour, a day): words for the card and the packet say so instead of a round number in the hundreds. */
export const LONG_WAIT = 90;

/** A burst's range in feet, in every wording the creatures use: "to a range of 180 feet", "up to 60 feet away", "within 60 feet", "lobs it up to 30
    feet". The sentence that holds the area first, then the rest. "within 10 feet of the target" is no range. */
export function burstRange(html) {
  const all = sentences(readable(html, { marks: true })), at = all.findIndex(s => s.includes("⟨area⟩"));
  const num = s => { const m = /\brange of (\d+)[ -](?:feet|foot|ft)/i.exec(s) ?? /\bup to (\d+)[ -](?:feet|ft)/i.exec(s) ?? /\b(?:within|to|at) (\d+)[ -](?:feet|ft)\b(?!\.? of the (?:target|creature|point|burst|corner|area))/i.exec(s) ?? /\b(\d+)[ -](?:feet|ft)\b\.? (?:away|of (?:it|them|him|her|the (?!target|creature|point|burst|corner|area)\w+)\b)/i.exec(s); return m ? Number(m[1]) : null; };
  if (at < 0) return null;
  const next = /⟨area⟩[^.⟨]{0,30}?\b(?:within|up to) (\d+) (?:feet|ft)\b(?!\.? of the (?:target|creature|point|area))/i.exec(all[at]); if (next) return Number(next[1]);
  const here = num(all[at]); if (here) return here;
  for (const s of [all[at - 1], all[at + 1], ...all]) { if (!s || /\b(?:moves?|pushe[sd]|pulled|Strides?|Fl(?:y|ies)|Leaps?|light)\b/.test(s)) continue; const n = /\b(?:range of|up to|within|point|away)\b/i.test(s) ? num(s) : null; if (n) return n; }
  return null;
}
const NOBODY = /^(?:in|within|must|itself|themself|themselves|himself|herself|takes?|that|who|and|or|with|of|on|for|is|are|attempts?|those|creatures?|targets?|it|its|they|her|him|his|to|by|trait|willing|allies|ally|enem(?:y|ies)|becomes?|can|caught|inside|have|has|gains?|automatically|affected|ones?|two|living|allied|you|yourself)$/i;
/** Whom an area leaves alone, from its text: { foes: true } "each enemy in", { self: true } "other than you", { living: true } "each living creature", { not: ["fey", "dragon"] } for
    "each non-fey creature", "other than the dragon", "fungi are immune to this effect". Null when it catches everyone. */
export function areaSpares(html) {
  const out = {}, not = new Set();
  for (const s of sentences(readable(html, { marks: true }))) {
    /* only words that say who is affected: "at its foes" is flavour (Stumblefoot curses "each creature in the area") */
    if (/\b(?:each|every|all|any|only) (?:of )?(?:the |its |their |his |her |your )?(?:enem(?:y|ies)|foes?)\b[^.]{0,40}?\b(?:in|within|inside|it can)\b/i.test(s) || /\benem(?:ies|y creatures?) (?:in|within) (?:a |an |the |this )?(?:area|⟨area⟩)/i.test(s) || /\beach enemy adjacent\b/i.test(s)) out.foes = true;
    if (/\b(?:each|every|all|any|to|of|the)?\s?living creatures? (?:in|within|inside|that|who|other|except|must|takes?|are|caught)\b(?! (?:critically )?(?:fails?|succeeds?|critically))/i.test(s) && !/\b(?:undead|nonliving|constructs?) (?:creature|take|are)|\bliving creatures? (?:and|or) (?:undead|constructs?)\b/i.test(s)) out.living = true;
    for (const m of s.matchAll(/\bnon-?([a-z]+)(?=(?:,? (?:and|or)|,) non-?[a-z]+| (?:creatures?|targets?|enem(?:y|ies)|in\b|within\b))/gi)) if (!["magical", "willing", "player", "hidden", "adjacent", "allied", "living"].includes(m[1].toLowerCase())) not.add(single(m[1]));
    /* "creatures other than the brine dragon": two words must both fit; words that name nobody are left out */
    const kind = (...ws) => { const keep = ws.filter(w => w && !NOBODY.test(w)).map(single); if (keep.length && ws[0] && !NOBODY.test(ws[0])) not.add(keep.join(" ")); };
    const other = /\bcreatures?\b[^.]{0,60}?\b(?:other than|except(?: for)?) (?:the |a |an |other )*([a-z][a-z'-]+)(?: ([a-z][a-z'-]+))?/i.exec(s); const list = /\bcreatures?\b[^.]{0,60}?\b(?:other than|except(?: for)?) ([a-z'-]+(?:, [a-z'-]+)*,? and [a-z'-]+)/i.exec(s);
    if (list) for (const w of list[1].split(/,? and |, /)) kind(w); else if (other) kind(other[1], other[2]);
    if (/\bnon-?allied (?:creature|target)s?\b/i.test(s)) out.foes = true;
    if (/\b(?:creatures?|each|all)\b[^.]{0,60}?\b(?:other than|except(?: for)?) you(?:rself)?\b/i.test(s)) out.self = true;
    const trait = /\bwith the ([a-z]+) trait (?:is|are) immune\b/i.exec(s); if (trait) kind(trait[1]);
    const bare = /^([A-Z][a-z'-]+(?: [a-z]+)?) (?:and ([a-z]+) )?(?:is|are) immune(?:\.|$| to all effects| to (?:[A-Z][a-z']+ )+[A-Z][a-z']+)/.exec(s); if (bare) { kind(bare[1].split(" ").at(-1)); if (bare[2]) kind(bare[2]); }
    if (/\bcreatures? (?:other than|except(?: for)?) (?:her|him|it|them)(?:self)?\b/i.test(s)) out.self = true;
    const im = /(?:^|\b(?:an?|the|other|all) )([a-z][a-z'-]+(?: [a-z][a-z'-]+)?) (?:is|are) (?:all )?immune to (?:this|these|the|its|their|her|his|each other's|another)\b/i.exec(s); if (im && !/\b(?:temporarily|then|and|who|that)$/i.test(im[1])) kind(im[1].split(" ").at(-1));
  }
  if (not.size) out.not = [...not];
  return Object.keys(out).length ? out : null;
}
const PLURAL = { fungi: "fungus", undead: "undead", fey: "fey", mephits: "mephit", dwarves: "dwarf", elves: "elf", wolves: "wolf", harpies: "harpy" };
const single = w => { const x = String(w).toLowerCase().replace(/'s$/, ""); return PLURAL[x] ?? (/ies$/.test(x) ? x.replace(/ies$/, "y") : /(?:ss|us|is)$/.test(x) ? x : x.replace(/s$/, "")); };
/** Is this creature left alone by an area? who: { ally, self, undead, notLiving, traits: [], name }. */
export function isSpared(spares, who = {}) {
  if (!spares) return false;
  if ((spares.foes && (who.ally || who.self)) || (spares.self && who.self)) return true;
  if (spares.living && (who.undead || who.notLiving)) return true;
  const words = new Set([...(who.traits ?? []).map(t => String(t).toLowerCase()), ...String(who.name ?? "").toLowerCase().split(/[^a-z'-]+/).map(single)]);
  return (spares.not ?? []).some(w => String(w).split(" ").every(x => words.has(x)));
}
/** "Any creature with the frightened condition takes additional sonic damage equal to twice the value of its frightened condition" (Destructive Croak): what
    each creature that has the condition takes more, as { condition, type, times }, or null (0.77.0). */
const EXTRA = /[;,]?\s*(?:and )?(?:any|each|an?|every) creatures? with the ([a-z-]+) condition takes? (?:an )?additional ([a-z]+) damage equal to (twice |double |three times )?(?:the value of )?(?:its|their|the creature's) \1(?: condition)?(?:'s)?(?: value)?/i;
export function conditionExtra(text) {
  const m = EXTRA.exec(String(text ?? "").replace(/[’‘]/g, "'")); if (!m) return null;
  return { condition: m[1].toLowerCase(), type: m[2].toLowerCase(), times: /three/i.test(m[3] ?? "") ? 3 : m[3] ? 2 : 1 };
}
/** The text without that part, for `beyondDamage`: it has lines of its own. */
export const withoutExtra = text => String(text ?? "").replace(/[’‘]/g, "'").replace(EXTRA, "");
/** What an ability or a basic-save spell does beyond the damage the module rolls, as its own sentences: the part the GM applies ("Creatures that fail
    also take 4d6 persistent fire damage"). "" when there is none. Its recharge and frequency aren't part of it. */
export function beyondDamage(text, max = 420) {
  const keep = [];
  for (const s of sentences(String(text ?? "").replace(/[’‘]/g, "'"))) {
    if (/^\W*(?:Frequency|Effect:)/i.test(s) || (/\bcan(?:'t|not)\b[^.]*\b(?:again|for \d+(?:d\d+)? rounds?)\b/i.test(s) && !/\b(?:fail|creatures?|targets?)/i.test(s))) continue;
    if (/\b(?:fails?|failed|fail(?:ing|ure)|critically|critical (?:success|failure|hit)|succeeds?|success)\b/i.test(s) || /^(?:Critical )?(?:Success|Failure)\b/.test(s)
      || /\b(?:creatures?|targets?|enem(?:y|ies)|they|it|each|those|area)\b[^.]*\b(?:also|additional(?:ly)?|is|are|becomes?|knocked|pushed|pulled|exposed|remains?)\b[^.]*\b(?:takes?|persistent|frightened|sickened|prone|pushed|pulled|stunned|slowed|drained|doomed|blinded|dazzled|deafened|enfeebled|clumsy|stupefied|immobilized|grabbed|restrained|fascinated|confused|off-guard|exposed|difficult terrain|hazardous|fatigued|paralyzed|petrified|unconscious|fleeing)\b/i.test(s)
      || /\bgains?\b[^.]*\b(?:temporary Hit Points|fast healing|resistance)\b|\bregains?\b[^.]*\bHit Points\b|\b(?:remains?|lasts?)\b[^.]*\b(?:round|minute|hour|area)|\bdifficult terrain\b|\bconceal(?:s|ed|ing)\b|\btakes? [^.]*\binstead\b/i.test(s)
      || /\bplus\b[^.]*\badditional\b[^.]*\bdamage to (?:undead|living)\b/i.test(s)) keep.push(s);   /* 0.77.0: Sunburst, Eclipse Burst */
  }
  const all = keep.join(" "); return all.length > max ? `${all.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : all;
}

const RESULTS = ["critical failure", "failure", "success", "critical success"], resultOf = l => /^\s*(Critical Success|Critical Failure|Success|Failure)\b/i.exec(l)?.[1].toLowerCase() ?? null;
/** A text with only the results somebody got (0.78.0): `got` holds them in words ("failure"). A result written as another one's ("as failure, but ...") brings
    that one along, a result that leaves the creature unaffected says nothing, and what a higher rank adds is in the numbers already. With nothing got, the text as it is. */
export function forResults(text, got = []) {
  const lines = String(text ?? "").split("\n").filter(l => !/^\s*Heightened\b/i.test(l)), by = new Map(lines.map(l => [resultOf(l), l]).filter(([r]) => r)), want = new Set((got ?? []).filter(Boolean)); if (!want.size || !by.size) return String(text ?? "");
  for (const r of want) { const as = /\bas (?:with |for )?(?:an? )?(critical failure|critical success|failure|success)\b/i.exec(by.get(r)?.replace(/^\s*(?:Critical )?(?:Success|Failure)\b/i, "") ?? "")?.[1].toLowerCase(); if (as && RESULTS.includes(as)) want.add(as); }
  return lines.filter(l => { const r = resultOf(l); return !r || (want.has(r) && !/^\s*(?:Critical )?(?:Success|Failure)\b[:.]?\s*(?:The \w+ |It |They )?(?:is|are) (?:unaffected|not affected)\.?\s*$/i.test(l)); }).join("\n");
}
/** A line for the GM that says "persistent damage" with no number gets it from the text's other half, when the text has just one (Acid Grip: "takes full damage
    and persistent damage"), and a move "in a direction of your choice" says whose hands move the token (0.78.0). */
export function filledIn(words, text) {
  const all = new Set([...String(text ?? "").replace(/^\s*Heightened\b.*$/gim, "").matchAll(/(\d+(?:d\d+)?(?: ?[+-] ?\d+)?) (?:persistent (\w+)|(\w+) persistent) damage/gi)].map(m => `${m[1]} ${m[2] ?? m[3]}`)), one = all.size === 1 ? [...all][0] : null;
  let s = String(words ?? ""); if (one) s = s.replace(/(\b(?:no|half|\d\S*) |\w+ing )?(\b(?:double|twice the) )?(?<![\w-])persistent damage\b(?! \(| equal)/gi, (m, no, twice) => no ? m : `${twice ?? ""}persistent damage (${one}${twice ? ", doubled" : ""})`);
  return s.replace(/\bin (?:a|any) direction of your choice\b/gi, "in a direction you choose (move the token yourself)");
}
/** A Strike whose hit alone grabs (0.78.0: a giant frog's Tongue Grab, an elephant's Grabbing Trunk), read from the attack effect's text; null when a save or
    a check comes between. most: the largest size it can hold ("med"), or null for any; rest: what its text says besides; ask: that says more than how
    long it holds, how far and how it is cut (a choker strangles), so the GM still has something to put on. */
export function hitGrabs(html) {
  const s = readable(html, { marks: true }).replace(/\n/g, " "); if (/⟨check⟩/.test(s)) return null;
  const m = /(?:^|[.] )(?:(?:Any |An? )?(?:(Tiny|Small|Medium|Large|Huge) or smaller )?creature hit by [^.]*? (?:is|becomes) (?:automatically )?Grabbed\b|If [^.]*? hits a creature with [^.]*?, that creature becomes Grabbed\b)([^.]*)\.?/i.exec(s); if (!m || /\b(?:already|that is|that's|critical(?:ly)?)\b/i.test(m[0].slice(0, m[0].search(/ (?:is|becomes) (?:automatically )?Grabbed/i))) || /^,? ?(?:unless|if|until|for)\b/i.test(m[2].trim())) return null;   /* a condition or an end of its own: the GM's */
  const tail = m[2].replace(/^ by (?:the |its )?[\w' -]+$/i, "").replace(/^[\s,]+(?:and )?/, "").trim(), rest = [tail ? `${tail[0].toUpperCase()}${tail.slice(1)}.` : "", s.slice(m.index + m[0].length).trim()].filter(Boolean).join(" ");
  const calm = /\bisn't Immobilized\b|\bsever(?:s|ed)?\b|\b(?:deals no|doesn't deal any) damage\b|\bmoves?\b|\breleases?\b|\bone \w+ at a time\b/i;
  return { most: { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge" }[m[1]?.toLowerCase()] ?? null, rest, ask: /⟨/.test(rest) || sentences(rest).some(x => !calm.test(x)) };
}
/** What an ability gives its target whatever the save, from the same reading: the sentences that name no result ("The target becomes Sickened 1",
    "The area is difficult terrain"). "" when there are none. */
export function unconditional(text, max = 420) {
  /* a result's own paragraph, and what a higher rank adds, are no part of it */
  const body = String(text ?? "").split("\n").filter(l => !/^\s*(?:(?:Critical )?(?:Success|Failure)|Heightened)\b/i.test(l)).join("\n");
  if (/\broll (?:a |1)?d\d+\b|\bone of the following\b|\bat random\b|\brandomly\b/i.test(body)) return "Its text has a list to roll on or choose from: see its card.";
  /* "is Dazzled for 1 round and must succeed at a save": the first half comes whatever the save */
  const all = sentences(beyondDamage(body, Infinity)).map(s => s.replace(/,? (?:and|then) (?:\w+ ){0,3}must (?:succeed|attempt|make)\b.*$/i, ".")).filter(s => !/\b(?:fail|succe|critical|sav(?:e|es|ing)\b|result|already)/i.test(s) && !/^(?:it|they|this(?: effect)?|these|the (?:target|creature|effect)) (?:can|remains?|lasts?)\b/i.test(s)).join(" ");
  return all.length > max ? `${all.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : all;
}
const LATER_IN = /(?:(?:enters?|starts?|begins?|ends?)(?:,? (?:or|and) )?)+(?:(?:its|their|a|his|her) turns?)?[^.,]*?\b(?:in(?:side)?|within|on) the \w+,?/gi;
/** A text without its lists and tables: what is in them is chosen or rolled, never all given (Necrotize, Draxie Dust). */
export const noLists = html => String(html ?? "").replace(/<(ul|ol|table)\b[\s\S]*?<\/\1>/gi, " ");
/** The results (0 critical failure to 3 critical success) a text calls unaffected: what it gives whatever the save isn't theirs. */
export const unaffected = text => String(text ?? "").split("\n").flatMap(l => { const m = /^\s*(Critical Success|Success|Failure|Critical Failure)\b[:.]?\s*(?:The|Each|That)? ?\w* ?(?:is|are) (?:unaffected|not affected)\b/i.exec(l); return m ? [{ "critical success": 3, success: 2, failure: 1, "critical failure": 0 }[m[1].toLowerCase()]] : []; });
/** When an area's save is asked (0.73.0): "only" for one a creature rolls later, starting or ending its turn there or going in (Entangling Flora, Web),
    so nobody rolls as it appears; "also" when it asks both (Vibrant Pattern); null when it asks once, as it is used. */
export function savesLater(html) {
  const later = /\b(?:starts?|starting|begins?|ends?|ending)(?: or (?:starts?|begins?|ends?))? (?:its|their|a|his|her|the) (?:next )?turns?\b|\benter(?:s|ing)?\b|\beach (?:time|round that)\b|\bwhenever\b|\bfirst time\b|\buses? an? [\w ]+ action\b/i;
  const now = /\b(?:that's|that is|that are|who is|who are) (?:with)?in an? ⟨?[\w-]+⟩?|\bwhen (?:you cast|(?:the|this) (?:spell|ability) is (?:cast|used))\b|\bwhen it (?:appears|is created)\b|\bin(?:side)? the (?:area|emanation|burst|cone|line|aura|cloud)(?:,| or| when| and)|\bcreatures? (?:standing )?in the ⟨?\w+⟩?,? (?:must|takes?)\b/i;
  const all = sentences(readable(html, { marks: true })).filter(s => !/^(?:Critical )?(?:Success|Failure)\b/.test(s) && !/^Heightened\b/i.test(s)), asks = s => /\bsav(?:e|es|ing throws?)\b/i.test(s) && !/\bnew \b|\bto end\b|\bpenalty to (?:[\w-]+ ){0,4}sav/i.test(s);
  let first = all.findIndex(asks);
  /* "... each creature that starts its turn there. It takes 2d10 damage, with a basic save": the sentence before says who and when; and a text whose save is only in PF2e's data (Toxic Cloud) goes by its damage */
  if (first < 0) { const hurt = all.find(s => /⟨damage⟩|\bdamage\b/.test(s) || /\bcreatures? that (?:ends?|starts?|begins?|enters?)\b/i.test(s)); return hurt && later.test(hurt) && !now.test(hurt) ? "only" : null; }
  if (first > 0 && /^(?:It|They|That creature|(?:Each|An) affected creature|The creature)\b/.test(all[first]) && later.test(all[first - 1]) && !later.test(all[first])) return now.test(all[first - 1].replace(LATER_IN, " later ")) ? "also" : "only";
  const rest = all.slice(first + 1).some(s => asks(s) && later.test(s));
  if (!later.test(all[first])) return rest || all.some((s, k) => k > first && later.test(s) && /\b(?:area|emanation|cloud|aura)\b/i.test(s) && /\b(?:same|affected|must|takes?)\b/i.test(s)) ? "also" : null;
  /* "each creature that starts its turn in the area" is later, for all that it says "in the area" */
  return now.test(all[first].replace(LATER_IN, " later ")) ? "also" : "only";
}

const RANKS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = w => /^\d+$/.test(w) ? Number(w) : RANKS.indexOf(w) > 0 ? RANKS.indexOf(w) : null;
/** A spell's range in feet from PF2e's text: "30 feet", "1,000 feet", a bare "60", "30 feet (see text)" and "30-foot emanation" are their number, "1
    mile" is 5280, "touch" is reach (touch: true), "touch or 30 feet" the longer; anything else ("", "planetary", "see text") is null. */
export function spellRange(range = "") {
  const t = String(range).trim().toLowerCase().replace(/(\d),(?=\d{3}\b)/g, "$1");
  if (/^touch\b(?!.*\d)/.test(t)) return { range: 0, touch: true };
  const mile = t.match(/(\d+|one|a)\s*miles?\b/); if (mile) return { range: (Number(mile[1]) || 1) * 5280, touch: false };
  const m = t.match(/(\d+)[\s-]*(?:feet|foot|ft\.?)(?![a-z])/) ?? t.match(/^(\d+)$/); return { range: m ? Number(m[1]) : null, touch: false };
}
/** How many creatures a spell targets, from PF2e's target text: "1 creature" 1, "up to 3 creatures" 3, "any number of creatures" 99; 0 for none, "you",
    or only objects. A number that counts something else (a level, a distance, Bulk) isn't one. */
export function spellTargets(target = "") {
  const t = String(target).trim().toLowerCase().replace(/[’‘]/g, "'");
  const beings = /creature|ally|allies|enemy|enemies|foe|animal|humanoid|person|people|undead|spirit|elemental|plant|fey|dragon|beast|character|willing|minion|familiar|companion|corpse|you\b/;
  if (!t || /^(?:you(?:rself)?|self)(?: only)?$/.test(t) || (/object|item|weapon|armor|corpse|square|door|lock|document|book|container|structure|cube|tree|vehicle|text|food|water|liquid|meal|portal|hazard|instrument|page|wall|gem|coin|rope|hinge|latch|snare|dirt|written|spell|cloth|garment|ammunition|arrow|bolt/.test(t) && !/creature|\bally\b|allies|enemy|enemies|\bfoe/.test(t))) return 0;   /* "1 animal", "1 humanoid" target creatures too */
  if (/^(?:varies|see text|special)/.test(t) || (/\b(?:burst|cone|emanation)s?\b/.test(t) && !beings.test(t))) return 0;
  if (/\bany number|\b(?:all|each|every) (?:\w+ ){0,2}(?:creature|ally|allies|enem|foe)|\b(?:one|1) or more\b|^(?:creatures|allies|enemies|foes)\b|\bas many\b/.test(t)) return 99;
  /* only a number that counts creatures: next to a being, not "within 30 feet" or "level -4" */
  const words = t.replace(/\b(?:within|level|rank|at least|no more than|less than|up to a distance of)\b[^,;]*/g, " ").replace(/\b(\d+)[ -](?:feet|foot|ft|bulk|minutes?|hours?)\b/g, " "), N = `(\\d+|${RANKS.slice(1).join("|")})`;
  const or = words.match(new RegExp(`\\b${N}\\s+(?:or|to)\\s+${N}\\b`)); if (or) return Math.max(1, count(or[1]) ?? 1, count(or[2]) ?? 1);   /* 0.58.0 (EB-54): "1 or 2 creatures" is up to 2 */
  let n = 0; for (const part of words.split(/\band\b|,/)) { const m = part.match(new RegExp(`\\b${N}\\b`)); if (m) n += count(m[1]) ?? 0; else if (/^\s*you\b/.test(part)) n += 1; else if (/\ban? /.test(part) && beings.test(part)) n += 1; }
  return Math.max(1, n);
}

/** Is this reaction the Reactive Strike under a name of its own ("As Reactive Strike, but ...": Coiled Strike, Aquatic Opportunity)? */
export const strikeKin = html => /^\W*As (?:an? )?(?:Reactive Strike|Attack of Opportunity)\b/i.test(readable(html));
/** What a creature's Reactive Strike is limited to, from its name and text: only: ["jaws"] (just those Strikes); concentrate: true when a concentrate
    action sets it off too (a balor); unsure: the words that make it not certain ("only if
    it's coiled": the GM decides); says: anything else its text adds ("on a critical hit, the target is knocked prone"), for the GM. {} for the plain one. */
export function reactiveLimit(name = "", html = "") {
  const t = readable(html), out = {};
  const byName = /\(([^)]*?) only\)/i.exec(String(name))?.[1], byText = /^\W*([a-z' ]+?) only\b/i.exec(t)?.[1];
  const only = (byName ?? (byText && byText.split(/\s+/).length <= 4 && !/\bcan\b/i.test(byText) ? byText : "")).toLowerCase().split(/\s+or\s+|,\s*|\s+and\s+/).map(x => x.trim()).filter(Boolean);
  if (only.length) out.only = only;
  /* the plain rule's own words (a trigger and an effect), the sentences on extra reactions, and one on the disrupting of actions leave it as it is */
  const odd = sentences(t).filter(s => !/ only\W*$/i.test(s) && !/extra reaction|additional reaction|same triggering action|more than one|^Trigger|^Make a melee Strike|multiple attack penalty|lash out|leaves an opening|disrupts? (?:that |triggering |the )?(?:action|concentrate|manipulate)|^\W*$/i.test(s) && !/^Effect\b/.test(s));
  if (odd.some(s => /\bconcentrate action\b/i.test(s))) out.concentrate = true;
  const rest = odd.filter(s => !/\bconcentrate action\b/i.test(s)), unsure = rest.filter(s => /\bonly (?:if|when|while)\b|\bmust\b|\bRequirements?\b|^\W*(?:If|When|While) (?:the|a|an|it|its|they|he|she)\b[^,]*\b(?:is|are)\b/i.test(s)), says = rest.filter(s => !unsure.includes(s));
  if (unsure.length) out.unsure = unsure.join(" ").slice(0, 240);
  if (says.length) out.says = says.join(" ").slice(0, 240);
  return out;
}
/** The reactions a round an ability gives beyond the usual one, by what they are for: { strike } a Reactive Strike only (a marilith's 5), { block } a
    Shield Block only, { either } one or the other; heads: true when the text counts them by something the module can't ("for each of its heads beyond
    the first"). Null for none, for one with another use, and for one that comes only sometimes ("during his rage"). */
export function extraReactions(html = "") {
  const all = sentences(readable(html)), at = all.findIndex(s => /\b(?:gains?|gets?|has|have|receives?) (?:an?|\w+) (?:extra|additional) reactions?\b/i.test(s)); if (at < 0) return null;
  const s = all[at], m = /\b(?:gains?|gets?|has|have|receives?) (?:an?|(\w+)) (?:extra|additional) reactions?\b/i.exec(s), rest = s.slice(m.index);
  if (!/\b(?:each|every|per) (?:round|turn)\b|\b(?:start|beginning) of\b|\bon (?:its|their|his|her) turn|\bregains? (?:its|their|his|her) actions/i.test(s) || /\brage\b|\bfrenzy\b|\bagainst (?:the|that|their)\b/i.test(s)) return null;
  const strike = /\bAttacks? of Opportunity\b|\bReactive Strikes?\b/i.test(rest), block = /\bShield Block\b/i.test(rest); if (!strike && !block) return null;
  const n = m[1] ? count(m[1].toLowerCase()) ?? 1 : 1;
  return { [strike && block ? "either" : strike ? "strike" : "block"]: n, ...(/\bfor each\b/i.test(s) ? { heads: true } : {}) };
}
/** "It must use a different head for each reaction": the word (head, weapon, limb), else null. */
export const oneEach = html => /\bmust use a different (\w+) for each (?:one|reaction|Reactive Strike|Attack of Opportunity)/i.exec(readable(html))?.[1]?.toLowerCase() ?? null;
/** Is there a reaction left this round for one more of a kind ("strike", "block", or "other": the usual one only)? used: { strike, block, other } so far (other: a dodge, Ferocity, a Step: no extra pays for those); extras: extraReactions of each of its
    items. The usual reaction covers any one that no extra does. */
export function reactionFree(used = {}, extras = [], kind = "strike") {
  const sum = k => extras.reduce((n, e) => n + (e?.[k] ? e.heads ? 99 : e[k] : 0), 0), now = k => (used[k] ?? 0) + (k === kind ? 1 : 0);
  const over = Math.max(0, now("strike") - sum("strike")) + Math.max(0, now("block") - sum("block"));
  return Math.max(0, over - sum("either")) + (used.other ?? 0) + (kind === "other" ? 1 : 0) <= 1;
}
/** Which Strikes a limited Reactive Strike may use: those whose name holds one of the words ("jaws"); every one when none matches (its attack goes by
    another name, so the GM is told instead of the reaction being lost). */
export function limitStrikes(strikes = [], only = []) {
  if (!only.length) return { strikes, matched: true };
  const words = s => String(s.name ?? "").toLowerCase(), keep = strikes.filter(s => only.some(o => words(s).includes(single(o)) || words(s).includes(o)));
  return keep.length ? { strikes: keep, matched: true } : { strikes, matched: false };
}

/** "Scarecrow's Leer", not "Scarecrow's Scarecrow's Leer" (0.77.0): a creature's power, said as its own once when the power's name begins with the
    creature's or a word of it (a Sandpoint Devil's Devil's Howl). */
export const powerOf = (by, power) => { const m = /^(.+?)['’]s\s+(.+)$/.exec(String(power ?? "")); return `${by}'s ${m && ` ${String(by).toLowerCase()} `.includes(` ${m[1].toLowerCase()} `) ? m[2] : power}`; };

/* 0.77.0 (TF-29): whom a rallying power helps. "All allied hryngars of equal or lower level that are within 20 feet", "themself and all orc allies
   within 60 feet" -> { self, kin, level, range }: every one of them gets the effect. several: the text speaks of allies in the plural, so it is
   never a gift to one friend, also when whom it means can't be read ("all guild-member allies"): that one is the GM's card. */
export const plainWords = html => String(html ?? "").replace(/@\w+\[[^\]]*\](?:\{([^}]*)\})?/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
/** Does an ability's text give its effect "until the end of" the user's own next turn (0.77.1: No Quarter!, whose PF2e effect ends at that turn's start)?
    self: the effect is on the user, whose own turn any wording means. On a friend, only words that can't mean the friend: "your", or the user by
    kind ("the ship captain's next turn"); "its", "their" and "the target's" may be the friend's own turn. Text that also names a turn's start is left alone. */
export function lastsPastTurn(html, { self = false } = {}) {
  const t = plainWords(html).replace(/’/g, "'"), ends = [...t.matchAll(/\buntil the end of ([^.;,]{1,40}?)\s+next turn\b/gi)].map(m => m[1].toLowerCase());
  if (!ends.length || /\buntil the (?:start|beginning) of\b[^.;,]{0,60}\bturn\b/i.test(t)) return false;
  return ends.every(who => self ? !/\b(?:target|foe|enemy|ally|triggering|creature)'s$/.test(who) : who === "your" || (/^the .+'s$/.test(who) && !/\b(?:target|foe|enemy|ally|triggering|affected|creature|recipient|victim)\b/.test(who)));
}
const KIN = { hryngar: ["duergar", "hryngar"], good: ["good", "holy"], evil: ["evil", "unholy"] };   /* PF2e's trait keeps the older name; an alignment no longer in its list is still on old creatures */
/* the user itself, named just before "and ... allies": "themself", "you", "the mystic", "Vare" (0.78.1: a chief whose text used its name was left out of its
   own war cry). Somebody else named there ("the hero and their allies") isn't: that text is the GM's. */
const NOT_SELF = /\b(?:heroe?s?|foes?|enem(?:y|ies)|targets?|creatures?|victims?|all(?:y|ies)|opponents?|land|area|others?|groups?|characters?)\b/i;
const SELF = /(?:\b(?:themsel(?:f|ves)|himself|herself|itself|you)|(?:^|[.;:] )The [\p{L}'-]+(?: [\p{L}'-]+)?|(?:^|[.,;:] |\b(?:to|gives|granting|grants) )\p{Lu}[\p{L}'-]*(?: (?:the |of )?\p{Lu}[\p{L}'-]*){0,3})$/u;
/** Whom a rallying power helps. name: the user's own name, for a text that calls it by it. */
export function rallyOf(html, traits = {}, name = null) {
  /* an area link with no words of its own ("allies in a @Template[emanation|distance:50]") reads as PF2e shows it */
  const raw = String(html ?? "").replace(/@Template\[([^\]]*)\](?!\{)/g, (all, x) => { const d = /distance:(\d+)/.exec(x)?.[1], k = /\b(emanation|burst|cone|line)\b/.exec(x)?.[1]; return d && k ? `${d}-foot ${k}` : all; });
  const t = plainWords(raw).replace(/’/g, "'"), several = /\ballies\b|\b(?:all|each|every) (?:allied|ally)\b/i.test(t), none = { several, to: null };
  /* more than a gift: a save or a check, a Strike it hangs on, damage, healing or a penalty, someone who can no longer get it, one weapon only, or an effect of
     several strengths: the GM's card. A bonus "to saving throws" is no save asked. */
  if (/@Check\[|@Damage\[|\{Effect:[^}]*\d\}/.test(raw) || /\bmust succeed\b|(?<!\bto )\battempts? (?:an?|the|their|its)\b|\bDC \d|\bsaves? (?:or|negates?)\b|\b(?:makes?|rolls?|needs?) (?:an? |the )?(?:[a-z]+ ){0,3}sav(?:e|ing throw)\b(?!s)|\b(?:makes?|then) (?:an? |two |up to [a-z]+ )?(?:[a-z-]+ ){0,2}Strikes?\b|\bif (?:it|the (?:attack|check)|this|that) (?:hits?|is|succeeds?)\b|\bon a (?:hit|success|critical)\b|\bpenalty\b|\bregains?\b|\btemporarily immune\b|\bwielded by\b|\bone of (?:two|three|four|the following)\b/i.test(t) || /(?<!\b(?:with|to|on|and|or|of|melee|ranged|unarmed|weapon|their|successful) )\bStrikes(?:[.,]| (?:an?|the|with)\b)/.test(t)) return none;
  const where = "(?: that (?:are|is))? (?:within (\\d+) feet|in an? (\\d+)-foot (?:emanation|radius))\\b(?! (?:can|who|that|with)\\b(?! can hear))", low = "( of equal or lower level)?";
  const m = new RegExp(`\\b(?:(?:all|each|every) )?(?:(?:their|its|his|her|your) )?(?:allied ([a-z-]+?)s?|(?:(?!all\\b|each\\b|every\\b|and\\b|their\\b|its\\b|his\\b|her\\b|your\\b|of\\b|to\\b|the\\b)([a-z-]+) )?all(?:y|ies)(?: with the ([a-z-]+) trait)?)${low}${where}`, "i").exec(t);
  if (!m) return none;
  const all = /^(?:all|each|every)\b/i.test(m[0]), before = t.slice(0, m.index).trimEnd(), who = /^(.*) and$/is.exec(before)?.[1] ?? null;
  if (/\bally\b/i.test(m[0]) && !all) return none;   /* "an ally within 30 feet" is one friend */
  if (/\b(?:of|for|if|or|than|one|two|three|four|five|six|several|\d+)$/i.test(before) && !/\b(?:all|each) of$/i.test(before)) return none;   /* "one of its allies", "+1 for each ally" */
  /* the last few words before "and": the user's own name, the start of a sentence, or "the chief" when its name says chief */
  const words = String(name ?? "").toLowerCase().split(/[^\p{L}'-]+/u).filter(Boolean), tail = /\bthe ((?:[\p{L}'-]+ ){0,3}[\p{L}'-]+)$/iu.exec(who ?? "")?.[1] ?? "", named = words.length > 0 && (who ?? "").toLowerCase().endsWith(words.join(" "));
  const phrase = /(?:^|[.;:,] )([^.;:,]*)$/.exec(who ?? "")?.[1] ?? "";
  const self = who != null && (named || (!NOT_SELF.test(phrase) && (SELF.test(who) || words.includes(tail.toLowerCase().split(" ").at(-1)))));
  if (who != null && !self) return none;   /* "the hero and their allies", "all orc and goblin allies" */
  const word = String(m[1] ?? m[3] ?? m[2] ?? "").toLowerCase(), plain = !word || word === "creature", kin = plain ? null : (KIN[word] ?? [word]).filter(k => k in traits || word in KIN && k === word && ["good", "evil"].includes(word));
  if (kin && !kin.length) return none;
  return { several, to: { self, kin, level: !!m[4], range: Number(m[5] ?? m[6]), word: plain ? null : word } };
}
/** Is a friend one of those a rallying power helps? who: { traits, level }, by: the level of the creature using it. */
export const rallies = (to, who, by) => (!to?.kin || to.kin.some(k => (who?.traits ?? []).includes(k))) && (!to?.level || Number(who?.level ?? 0) <= Number(by ?? 0));
export const rallyWords = to => to.hasten ? `every ${to.word ? `${to.word} ` : ""}friend within ${to.range} feet who can hear {them} and shares a language` : `${to.self ? "{themself} and " : ""}every ${to.word ? `${to.word} ` : ""}friend${to.level ? " of {their} level or lower" : ""} within ${to.range} feet`;
/** An order that quickens every friend who hears it, for a Step or a Stride alone (0.87.9: an ogre boss's Bellowing Command, a dwarf general's Advancing Orders):
    { word: the kind it speaks to, or null for every friend }. Null for any other text. It names no distance: HASTEN_FEET is the module's own, a voice over a fight. */
export const HASTEN_FEET = 60;
export function hastenOf(html) {
  const m = /\beach (?:([a-z-]+) )?ally who hears and understands this command becomes quickened until the end of (?:that ally's|its|their) next turn,? but (?:it |they )?can use the extra action only to Step or Stride\.?$/i.exec(plainWords(String(html ?? "").replace(/@UUID\[[^\]]*\.([^\].]+)\](?!\{)/g, "$1")).replace(/’/g, "'"));
  return m ? { word: m[1]?.toLowerCase() ?? null } : null;
}
/** Is a friend of the kind such an order speaks to? By its trait, or by its name when it shares a trait with whoever shouts (an ogre spider is no ogre). */
export const sameKind = (word, who, by) => !word || (who?.traits ?? []).includes(word) || (new RegExp(`\\b${word}s?\\b`, "i").test(who?.name ?? "") && (who?.traits ?? []).some(t => (by?.traits ?? []).includes(t)));
/** The steps an extra action pays for, in words: "a Strike or a Stride". */
export const extraFor = kinds => (kinds ?? []).map(k => `a ${k[0].toUpperCase()}${k.slice(1)}`).join(" or ");
