/* Powers made of several plain actions (0.75.0): a Pounce is a Stride and then a Strike, a Gallop two Strides, a Daredevil Strike a Stride, a Strike and a
   Step. The module can do each of those, so it does the power as they are, instead of posting its card for the GM. Pure.
   `partsOf` reads the text; every sentence of it must be understood, or the power stays a card (a run that leaves a rule out is worse than a card).
   A plan names the power once ("to", "target", "strike", "then"); `expandParts` turns that step into one step for each part, which run, record and resume as any
   Stride or Strike does. */
const THEY = "(?:it|they|he|she|the [\\w' -]+?)", ITS = "(?:its|their|his|her)", MOVE = "Strides?|Steps?|Flies|Fly|Swims?";
const KIND = { strides: "stride", stride: "stride", steps: "step", step: "step", flies: "fly", fly: "fly", swims: "swim", swim: "swim" };
/* how far: twice, up to double its Speed, up to its Speed, up to half its Speed, up to 10 feet */
const FAR = `(?: (twice)| up to (?:(double|twice|half) )?${ITS} (?:[\\w]+ )?Speed| up to (\\d+) feet)?`;
const WHO = "(?:The |An? )?[\\w'’ ()-]+?";
const STRIKE = `(?:can (?:then )?)?makes? (?:an?|one) (?:((?!Paired\\b)[\\w'-]+(?: bash)?) )?Strike(?: (?:against|at) (?:an?|that|one) (?:enemy|creature|target|foe)| with ${ITS} ([\\w'-]+)| at an? [–−-](\\d) penalty)?`;
const END = "(?: at the end of (?:that|the|this) movement| when (?:it|they) (?:arrives?|finish(?:es)?))?";
const FORMS = [
  /* moves, [then moves again,] then one Strike */
  [new RegExp(`^${WHO} (${MOVE})${FAR}(?: or (Flies|Swims|Climbs|Burrows))?(?:${"(?:,? and then|,? then|,? and|,)"}) ${STRIKE}${END}$`, "i"), m => ({ parts: [move(m[1], m[2], m[3], m[4], m[5]), strike(m[6] ?? m[7], m[8])] })],
  /* moves, a Strike, then a second move */
  [new RegExp(`^${WHO} (${MOVE})${FAR}, ${STRIKE}, (?:and )?then (${MOVE})${FAR}$`, "i"), m => ({ parts: [move(m[1], m[2], m[3], m[4]), strike(m[5] ?? m[6], m[7]), move(m[8], m[9], m[10], m[11])] })],
  /* moves only */
  [new RegExp(`^${WHO} (${MOVE})(?: or (Flies|Swims))?${FAR}(?:, with ${ITS} Speed increased by (\\d+) feet)?$`, "i"), m => ({ parts: [{ ...move(m[1], m[3], m[4], m[5], m[2]), ...(m[6] ? { plus: Number(m[6]) } : {}) }] })],
];
function move(verb, twice, share, feet, or) {
  const kind = KIND[verb.toLowerCase()], alt = KIND[(or ?? "").toLowerCase()];
  const x = twice || /double|twice/i.test(share ?? "") ? 2 : /half/i.test(share ?? "") ? 0.5 : 1;
  return { do: kind, ...(x !== 1 ? { x } : {}), ...(feet ? { feet: Number(feet) } : {}), ...(alt ? { or: alt } : {}) };
}
const strike = (word, less) => ({ do: "strike", ...(word && !/^melee$/i.test(word) ? { w: word.toLowerCase() } : {}), ...(/^melee$/i.test(word ?? "") ? { melee: true } : {}), ...(less ? { bonus: { n: -Number(less) } } : {}) });
/* words that change the Strike's own damage: PF2e's damage roll can't be given them, so such a power stays a card */
const DAMAGE = /\b(?:damage (?:is|are) increased|damage increases|additional \d|extra (?:damage|\d)|half damage|bonus to (?:its |their )?damage|fatal|deadly|damage dic?e|deals? (?:an )?(?:additional|extra)|deals? [^.]*\bdamage\b)/i;
/** The parts of a power: null when its first sentence is none of these forms, else { parts, sure, hidden, after }. text: its words, markup read already.
    parts: { do: stride | step | fly | swim, x (2: twice its Speed), feet, plus (feet added to its Speed), or } and { do: "strike", w (a word of the
    Strike's name), melee, opt (only with a foe in reach at the end), bonus: { n, ifMoved, start } }. after: [{ w, crit }], what its text adds to a hit. */
export function partsOf(text) {
  const body = String(text ?? "").replace(/\b(?:Requirements?|Frequency|Trigger)\b:?\s*[^\n]*?(?=\n|\bEffect\b|$)/g, " ").replace(/^\s*Effect\b:?/gm, " ").replace(/\s+/g, " ").trim();
  const all = body.split(/(?<=[.!])\s+/).map(s => s.replace(/[.!]\s*$/, "").trim()).filter(Boolean); if (!all.length) return null;
  let got = null; for (const [re, make] of FORMS) { const m = re.exec(all[0]); if (m) { got = make(m); break; } }
  if (!got || / Raises? | Interacts? /.test(all[0])) return null;
  if (/\bcan (?:then )?make\b/i.test(all[0])) for (const p of got.parts) if (p.do === "strike") p.opt = true;   /* "and can then make a Strike": it may be left out */
  const { parts } = got, out = { parts, sure: true }; let strikeAt = parts.findIndex(p => p.do === "strike");
  for (const s of all.slice(1)) {
    let m;
    if (strikeAt < 0 && (m = new RegExp(`^If ${THEY} ends? ${ITS} movement within (?:melee )?(?:reach|range) of (?:at least )?(?:one|an?) (?:enemy|creature|target|foe), ${THEY} (?:can )?makes? an? ([\\w'-]+) Strike against (?:(?:that|the) (?:enemy|creature|target|foe)|it|them)$`, "i").exec(s))) { parts.push({ ...strike(m[1]), opt: true }); strikeAt = parts.length - 1; continue; }
    if (strikeAt >= 0 && new RegExp(`^If ${THEY} (?:began|begins|started) this (?:action|activity) Hidden, ${THEY} remains? Hidden until after (?:the attack|the Strike|(?:this|the) (?:ability|action|activity)'s Strike)$`, "i").test(s)) { out.hidden = true; continue; }
    if ((m = new RegExp(`^(?:During (?:the|this|these|both) (?:Strides?|movement), )?${THEY} (?:has|have|gains?) an? \\+(\\d+)-foot (?:circumstance |status )?bonus to ${ITS} (?:\\w+ )?Speeds?(?: (?:during|for) (?:the|this|these|both) (?:Strides?|movement))?$`, "i").exec(s))) { for (const p of parts) if (p.do !== "strike" && p.do !== "step") p.plus = Number(m[1]); continue; }
    if (strikeAt >= 0 && (m = new RegExp(`^(?:As long as|If) ${THEY} (?:moved|moves|Strode) at least (\\d+) feet( (?:away )?from ${ITS} starting (?:position|point|space|location))?, ${THEY} gains? a \\+(\\d) circumstance bonus to (?:its|this|their|the) (?:attack roll|Strike)$`, "i").exec(s))) { parts[strikeAt].bonus = { n: Number(m[3]), ifMoved: Number(m[1]), ...(m[2] ? { start: true } : {}) }; continue; }
    if (strikeAt >= 0 && !DAMAGE.test(s) && (/^(?:If|When) (?:the|this) (?:attack|Strike) (?:hits|is successful|critically hits|succeeds)\b/i.test(s) || /^An? [\w ,]*?creature (?:struck|damaged|hit) by this (?:attack|Strike)\b/i.test(s) || /^This (?:[\w'-]+ )?Strike gains (?:Improved )?(?:Knockdown|Push|Grab)$/i.test(s) || new RegExp(`^(?:If|When) ${THEY} (?:hits?|critically hits?|damages?)\\b[^,]*\\bStrike\\b`, "i").test(s))) { (out.after ??= []).push({ w: `${s}.`, ...(/critically hits/i.test(s) ? { crit: true } : {}) }); continue; }
    out.sure = false;
  }
  return out;
}
const named = (word, name) => ` ${String(name ?? "").toLowerCase().replace(/[^a-z0-9']+/g, " ")} `.includes(` ${word} `);
const fits = (p, s) => (!p.w || named(p.w, s.name)) && !(p.melee && s.ranged);
/** The same for one creature: a power whose Strike it hasn't got, or a kind of move it has no Speed for, stays a card. strikes: [{ name, ranged }]. */
export function partsFor(read, { strikes = [], speeds = {} } = {}) {
  if (!read?.sure) return null;
  for (const p of read.parts) if (p.do === "strike" ? !strikes.some(s => fits(p, s)) : !(speeds[p.do === "step" ? "stride" : p.do] > 0) && !(p.or && speeds[p.or] > 0)) return null;
  return read;
}
/** The same without the numbers PF2e adds itself: the creature's sheet has a toggle for the power ("Gallop") and it is on now, so its Speed and its attacks
    hold them already. rules: the item's own; on: (domain, option) => is it on. */
export function lessToggled(read, rules = [], on = () => false) {
  if (!read || !rules.some(r => r?.key === "RollOption" && r.toggleable && on(r.domain ?? "all", r.option)) || !rules.some(r => r?.key === "FlatModifier")) return read;
  return { ...read, parts: read.parts.map(({ plus, bonus, ...p }) => p) };
}
/** How far a part goes, in feet, for a creature of that Speed. */
export const partFeet = (part, speed) => { const f = ((Number(speed) || 0) + (part?.plus ?? 0)) * (part?.x ?? 1); return Math.floor((part?.feet ? Math.min(part.feet, f) : f) / 5) * 5; };
const VERB = { stride: "Stride", step: "Step", fly: "Fly", swim: "Swim", strike: "Strike" };
/** What the thinker reads: what the module does with the power and which fields say how. speeds as in partsFor. */
export function partsWords(read, { speeds = {}, strikes = [] } = {}) {
  let moves = 0; const say = p => {
    if (p.do === "strike") { const many = strikes.filter(s => fits(p, s)).length > 1; return `${p.opt ? "if you name one, " : ""}a ${p.w ?? (p.melee ? "melee" : "")}${p.w || p.melee ? " " : ""}Strike at "target"${many ? ` ("strike": which one)` : ""}`; }
    const field = moves++ ? "then" : "to"; if (p.do === "step") return p.x === 2 ? `2 Steps, ending on "${field}"` : `a Step to "${field}"`;
    const one = k => `${VERB[k]} (up to ${partFeet(p, speeds[k])} feet)`; return `${[p.do, p.or].filter(k => k && speeds[k] > 0).map(one).join(" or ")} to "${field}"`;
  };
  return read.parts.map(say).join(", then ");
}
const near = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
/** One plan step of such a power as its parts, or { reason }. ab: the ability, with `parts` from `partsFor`. here, elev: where it stands then. */
function partSteps(step, ab, { ctx, here, elev, routes }) {
  const out = [], n = ab.parts.parts.length, made = (k, s, more = {}) => out.push({ ...s, power: { of: ab.id, k, n, name: ab.name, ...more } });
  const strikes = ctx.strikes ?? []; let moves = 0, at = here;
  for (const [k, p] of ab.parts.parts.entries()) {
    if (p.do === "strike") {
      if (step.target == null) { if (p.opt) continue; return { reason: `${ab.name} needs "target": the creature its Strike goes at.` }; }
      const can = strikes.filter(s => fits(p, s)), ready = can.filter(s => !s.dropped && !s.sheathed); let s = null;
      if (step.strike != null) { s = can.find(x => x.id === step.strike); if (!s) return { reason: `${ab.name}'s Strike can't be "${step.strike}": "strike" is ${can.map(x => `"${x.id}"`).join(" or ")}.` }; }
      else { const from = ready.length ? ready : can; if (from.length > 1) return { reason: `${ab.name} needs "strike", which Strike {they} {makes|make}: ${from.map(x => `"${x.id}"`).join(" or ")}.` }; s = from[0]; }
      if (!s) return { reason: `{they} {has|have} no Strike for ${ab.name}.` };
      made(k, { do: "strike", item: s.id, target: step.target }, { ...(p.bonus ? { bonus: p.bonus } : {}), ...(ab.parts.after ? { after: ab.parts.after } : {}), ...(ab.parts.hidden ? { hidden: true } : {}) }); continue;
    }
    const field = moves++ ? "then" : "to", to = p.do === "step" && p.x === 2 && n === 1 && Array.isArray(step.then) ? step.then : step[field];   /* two Steps written as "to" and "then" end on "then" */
    if (!Array.isArray(to)) { if (field === "then") continue; return { reason: `${ab.name} needs "to", the square its ${VERB[p.do]} ends on.` }; }
    const kind = p.or && (p.do === "stride" ? step.height != null || elev > 0 || !(ctx.speed > 0) : false) ? p.or : p.do, budget = { ...(p.x ? { x: p.x } : {}), ...(p.feet ? { feet: p.feet } : {}), ...(p.plus ? { plus: p.plus } : {}) };
    /* two Steps: the square between is one that a Step can reach and leave again */
    if (kind === "step" && p.x === 2 && at && near(at, to) > 1) {
      const far = q => Math.hypot(q[0] - at[0], q[1] - at[1]) + Math.hypot(q[0] - to[0], q[1] - to[1]), round = [-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => [at[0] + dx, at[1] + dy])).filter(q => near(q, at) === 1 && near(q, to) === 1).sort((p, q) => far(p) - far(q));   /* the straightest first */
      if (Array.isArray(step.then) && Array.isArray(step.to) && near(step.to, at) === 1 && near(step.to, to) === 1) round.unshift([...step.to]);   /* its own square between, when it named one */
      const via = round.find(q => { const a = ctx.route?.(at, q, routes, { step: true, kind: "step" }); if (!a?.ok || a.cost > 5) return false; const b = ctx.route(q, to, [...routes, a.route], { step: true, kind: "step" }); return b.ok && b.cost <= 5; });
      if (!via) return { reason: `two Steps don't get {them} to [${to[0]}, ${to[1]}] (5 feet each, never into difficult terrain).` };
      made(k, { do: "step", to: via }, { half: 1 }); made(k, { do: "step", to: [...to] }, { half: 2 }); at = to; continue;
    }
    made(k, { do: kind, to: [...to], ...(kind === "fly" && step.height != null ? { height: step.height } : {}) }, budget); at = to;
  }
  return { steps: out };
}
/** Does a power's text have its user Interact to reload (Running Reload, Double Reload)? Not one that also Strikes with it (Feline Skirmish: loaded and shot
    again, in any order), a friend's reload, or a troop's volley (no Interact, and its weapons never owe one). */
export const reloadsIn = text => !/\bStrikes?\b/.test(text ?? "") && String(text ?? "").split(/\n|(?<=[.!?])\s+/).some(s => /\bInteracts? to (?:draw or )?reload\b/.test(s) && !/\bally\b|\bwithout a free hand\b/.test(s));
const COUNTED = { a: 1, an: 1, one: 1, single: 1, another: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** How many attacks a card power's text makes toward the multiple attack penalty (0.75.0 live test: a fist after a Flurry of Blows card was rolled with no
    penalty): what it says it counts as, else the Strikes it names. A number that isn't fixed ("up to four", "against each") is 2, where the penalty stops
    growing. 0: it makes none, or someone else makes them. */
export function strikesMade(text) {
  let n = 0, verb = 0, hands = 0; text = String(text ?? "").replace(/\u2019/g, "'");
  for (const line of String(text ?? "").split(/\n|(?<=[.!?;])\s+/)) {
    const as = /\bcounts? as (?:only )?(one|two|three|four|a number of) (?:attacks?|Strikes?)\b/.exec(line); if (as) return COUNTED[as[1]] ?? 2;
    const s = line.trim().replace(/\(with the same modifier[^)]*\)/, "").replace(/^Effect\s+/, "").replace(/^(?:After|While|When)\b[^,]*, (?=.*\bStrikes?\b)/, "");
    if (/^(?:Requirements?|Trigger|Frequency|Prerequisites?|Until|After|While|When|If [^,]*\bStrikes?\b|The (?:first|next)|Each (?!Strike|attack))\b|\bnext (?:[\w'\u2019-]+ ){0,3}Strike\b|\bas a reaction\b|, who can\b|\b(?:target|creature|ally|allies|enemy|enemies)s? (?:(?:that|who|can|then|immediately|successfully) )*(?:makes?|Strikes)\b/.test(s)) continue;
    const m = /(?<!\b(?:can't|cannot|to|don't|doesn't|until it) )\b(?:[Mm]akes?|making|[Aa]ttempts?|rolls)\b(.*)$/.exec(s), many = /\bup to (?:two|three|four|five|six)\b[^,]*\bStrikes\b|\bnumber of\b[^,]*\bStrikes\b|\bStrikes? (?:once )?(?:against|with) (?:each|up to|any)\b|\bone Strike with each\b/.test(s);
    /* 0.76.1: a Grapple, Trip, Shove, Disarm or Reposition it attempts counts too, unless it hangs on something ("if it hits") or the text says it doesn't count */
    if (/(?<!\b(?:can't|cannot|to|don't|doesn't|can|may) (?:then )?)\battempts? (?:an? (?:single )?Athletics check )?to (?:Grapple|Trip|Shove|Disarm|Reposition)\b/.test(s) && !/^If\b|^On an? (?:hit|success|critical)|\bgains?\b/.test(s) && !/\b(?:doesn't|does not|isn't|neither)\b[^.]*\bcount(?:s|ed)? toward\b/.test(text)) hands++;
    let here = 0; if (m) for (const x of m[1].matchAll(/\b(a|an|one|single|another|two|three|four|five|six)\b(?: [\w'\u2019-]+){0,5}? Strikes?\b/gi)) here += COUNTED[x[1].toLowerCase()];
    if (m && many) here = Math.max(here, 2);
    if (!here && m && /^(?: [\w'\u2019-]+){1,5} Strike\b/.test(m[1])) here = 1;
    /* the word as its verb ("then Strikes with it", "Strikes, Steps, then Strikes again"), and a bomb thrown "as a ranged Strike" */
    if (!here && !m) verb += /\bas an? (?:ranged |rock )?Strike\b/.test(s) ? 1 : [...s.matchAll(/(^|[^,;]*[,;] )?(?:(?:The|the|They|they|It|it|An?) (?:(?!(?:its|their|with|all|deals|gains|and)\b)[\w'\u2019~-]+ ){0,3}|\b(?:and|then) |^)Strikes(?= (?:with|an?|the|that|again|at|in any)\b|[.,])/g)].filter(x => !/\b(?:resistance|Speed|saves?|aura)\b/.test(x[0])).length;
    n += here;
  }
  return (n || verb) + hands;
}
/** A plan with each such power's step written out as its parts: { steps, nums (each step's number in the plan as written), changed } or { ok: false, reason }. */
export function expandParts(plan, ctx) {
  const list = plan?.steps ?? [], steps = [], nums = []; let changed = false, here = ctx?.me?.square ?? null, elev = Number(ctx?.me?.elev) || 0; const routes = [];
  for (const [i, s] of list.entries()) {
    const ab = s?.do === "ability" ? (ctx?.abilities ?? []).find(a => a.id === s.item && a.parts) : null;
    if (ab) { const r = partSteps(s, ab, { ctx, here, elev, routes }); if (r.reason) return { ok: false, reason: `Step ${i + 1}: ${r.reason}` }; changed = true;
      for (const [j, x] of r.steps.entries()) { if (j === 0) x.power.first = true; steps.push({ ...x, ...(s.why ? { why: s.why } : {}) }); nums.push(i + 1); } }
    else { steps.push(s); nums.push(i + 1); }
    for (const x of ab ? [{ to: s.to }, { to: s.then }] : [s]) if (Array.isArray(x?.to) && !["command-animal"].includes(x.do)) here = x.to; if (s?.height != null) elev = s.height;
  }
  return { ok: true, steps, nums, changed };
}
const apart = (a, b) => { const x = Math.abs(a[0] - b[0]), y = Math.abs(a[1] - b[1]); return 5 * (Math.max(x, y) + Math.floor(Math.min(x, y) / 2)); };
/** How far a move part really went, in feet, by the squares (difficult terrain costs Speed, not distance): along its way, or from where it began (start). */
export function movedFeet(step, rec, start = false) {
  const at = rec?.moved?.to; if (!at || !step?.from) return 0; if (start) return apart(step.from, at);
  const way = step.route ?? [], end = way.findIndex(q => q[0] === at[0] && q[1] === at[1]); if (end < 0) return apart(step.from, at);
  let feet = 0, odd = false; for (let k = 1; k <= end; k++) { const both = way[k][0] !== way[k - 1][0] && way[k][1] !== way[k - 1][1]; feet += both && odd ? 10 : 5; if (both) odd = !odd; } return feet;
}
/** Whether step i is followed by another part of the same power. */
export const morePart = (steps, i) => { const a = steps?.[i]?.power, b = steps?.[i + 1]?.power; return !!a && !!b && a.of === b.of && !b.first; };
/** The first step of the power step i is a part of. */
export const partStart = (steps, i) => { let k = i; while (k > 0 && steps[k].power && !steps[k].power.first && steps[k - 1].power?.of === steps[k].power.of) k--; return k; };
/** The name of a power a change would leave only some parts of, or null. was, now: the plan's steps before and after the change. */
export function tornPower(was, now) {
  const runs = list => { const out = []; for (const s of list ?? []) { const p = s?.power, l = out.at(-1); if (!p) { out.push(null); continue; } if (l && l.of === p.of && !p.first) l.ks.push(`${p.k}${p.half ?? ""}`); else out.push({ of: p.of, name: p.name, ks: [`${p.k}${p.half ?? ""}`] }); } return out.filter(Boolean).map(x => ({ ...x, key: `${x.of} ${x.ks}` })); };
  const whole = runs(was).map(x => x.key); return runs(now).find(x => !whole.includes(x.key))?.name ?? null;
}
