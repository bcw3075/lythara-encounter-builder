/* THE ONE SCHEMA OF A WRITTEN NATURE (step N8): what a file under natures/all/ holds, and what each word a writer may pick means. The loader (all.mjs), the validator (check.mjs), the numbers (LADDERS in brain.table.mjs) and the ask to the outside writer (ask.mjs)
   all read it here, so none of them can know another list. No number stands here: a writer picks a word, and brain.table.mjs says what it weighs.
     { schema: 1, name, words: { ...LINES, seen: [...], playsBadly: [{ fact, cause }] }, sure: { a word of SURE for each line }, plays: { ...PLAYS }, lacks: [what the words say and no pick can hold] }
   Each thing in `plays` is { is, from }, a list of them where `list` says so. from: the piece of the words it was read out of, word for word. */
import { DISCIPLINES, MINDS, MISTAKES } from "../brain.table.mjs";

export const SCHEMA = 1, SILENT = "entry silent";
/** The lines, in the order a reader wants them: [its name, the most characters, what it says]. */
export const LINES = {
  mind: ["Mind", 240, "how clever it is and how that shows"],
  goesFor: ["Goes for", 240, "whom it attacks first, and whom next"],
  fightsBy: ["Fights by", 240, "how it goes about it, in the order it does things"],
  givesUp: ["Gives up", 240, "what makes it break off, or that nothing does"],
  discipline: ["Discipline", 240, "how it works with its own side"],
  knows: ["Knows about its enemies", 240, "what it knows of the heroes at a first meeting"],
  notes: ["Notes", 600, "what no other line can hold"],
  wants: ["What it wants here", 240, "why it is in this fight at all, and what would end that"],
  fallenAndHeld: ["With the fallen and the held", 240, "what it does with someone who lies there, and with someone in its grip"],
  temper: ["Temper", 240, "what runs away with it, or that nothing does"],
  alone: ["Alone", 240, "how it fights with none of its side near"],
  withItsKind: ["With its own kind", 240, "how several of them fight"],
  underALeader: ["Under a leader", 240, "what an order is worth to it"]
};
/** The two lists among the words: [name, fewest, most, the most characters of each piece]. */
export const SEEN = ["What you should see", 3, 8, 240], BADLY = ["How it plays badly, and the cause", 1, 4, 240];
/** How sure a line is. */
export const SURE = { sure: "the entry says so", likely: "the entry points to it", guess: "it fits the entry, which doesn't say it", [SILENT]: "the entry says nothing about it, and the line says just that" };

const silent = to => ({ [SILENT]: `the entry doesn't say: ${to}` }), pick = (title, words, more = {}) => ({ title, words, ...more }), ANY = [...MINDS], WITS = ["simple", "cunning", "tactician"];
/** What the brain reads. words: every value there is, with its meaning. needs: the Minds that must have it. list: [fewest, most]. line: the line of the words it belongs to. with: also names a Strike, ability or spell of its card. */
export const PLAYS = {
  mind: pick("Its Mind", { mindless: "no thought at all, a fixed way of doing", animal: "instinct: hunts, runs when hurt, knows no orders", simple: "one idea at a time, straight at it", cunning: "picks its targets and its moments, knows when a fight is lost", tactician: "trained to plan a fight and keep to the plan" }, { needs: ANY, line: "mind" }),
  discipline: pick("Its Discipline", { none: "works with nobody", pack: "no orders, but by instinct it hunts beside its own", loose: "follows its band while that suits it", trained: "the band's plan comes before its own wishes until it gives up", drilled: "the order is the order, even at its own cost" }, { needs: ANY, line: "discipline" }),
  temper: pick("Its temper", { steady: "nothing runs away with it", wild: "anger, greed or joy runs away with it", proud: "it can't bear to be defied or to look weak", timid: "easily frightened off", ...silent("the kind's usual temper is played") }, { needs: ANY, line: "temper" }),
  about: pick("What it is about in a fight, the most pressing first", {
    "bring down": "it fights to bring somebody down; always open, so it stands last",
    "seize": "it fights to get hold of one and keep that one (needs a grab); always open, so it stands last",
    "shoot or cast": "it fights from afar with shots, spells or powers, behind its friends; always open, so it stands last",
    "guard its place": "it does nothing until someone enters its place or attacks it, and goes no farther than that place (needs `post`); stands alone",
    "feed or hold": "someone in its grip or lying near comes before all else (needs `wants`: feeding)",
    "feed": "someone lying near comes first, until something hurts it (needs `wants`: feeding)",
    "guard its meal": "once it has brought one down it stands over that one (needs `wants`: a meal)",
    "lie in wait": "when it starts hidden it stays so until someone comes near",
    "hold the line": "shoulder to shoulder with two others while they stand",
    "answer a challenge": "whoever hurt or defied it in front of its own comes first (for one that shoots or casts)"
  }, { needs: ANY, list: [1, 4], line: "fightsBy" }),
  goesFor: pick("Whom it goes for, the strongest leaning first", { near: "the nearest", small: "the smallest", alone: "whoever stands apart from the others", hurt: "whoever looks hurt", shared: "whoever its friends are already on", same: "the one it has already been at", hurter: "whoever hurt it badly just now", prize: "whoever carries the finest arms and gear" }, { needs: ANY, list: [1, 6], line: "goesFor" }),
  shoots: pick("When it shoots, throws or spits instead of closing in (needed when it has a ranged Strike)", { "never": "it has something to throw and doesn't bother", "only when it can reach nobody": "it runs in, and throws only when nobody can be reached", "until its friends are close": "it shoots while few of its side are at a foe, then joins them", "until a foe is beside it": "it shoots as long as nobody stands next to it", "whenever that hurts more": "whichever does more harm at the moment" }, { line: "fightsBy" }),
  ways: pick("Its ways of fighting", { "charges in": "straight at them, waiting for nobody", "opens with a grab": "tries to get hold of one first (needs a Strike with Grab)", "uses on the held": "what it uses on the one in its grip, named in `with`", "close weapon": "the one weapon it uses on whoever is beside it, named in `with`", "trips them": "knocks them off their feet, then hits (needs a weapon that trips)", "raises its shield": "keeps an action for its shield (needs a shield)", "strikes and slips back": "after two blows it Steps back out of reach in place of a third (the sneaky and the cowardly)", "uses a power": "a power or spell it wants to use first, named in `with`; `on` says at whom" }, { list: [0, 6], line: "fightsBy", with: ["uses on the held", "close weapon", "uses a power"] }),
  wants: pick("What it wants here", { "a meal": "one victim down is enough", "feeding": "it eats whoever lies there, then and there", "its place kept": "nobody in the place it guards", "loot or trophies": "things to take", "sport": "it enjoys the hurting", "captives": "someone to carry off", "its orders": "somebody sent it", "to be left alone": "it defends itself, its young or its lair", "to win": "it wants them beaten", ...silent("it fights to win") }, { needs: ANY, line: "wants" }),
  fallen: pick("What it does with someone who lies there", { leaves: "leaves them for whoever still stands", feeds: "eats them while others still stand", "keeps hitting": "now and then hits one who is down, though others stand", robs: "stops to take something from them", ...silent("it leaves them") }, { needs: ANY, line: "fallenAndHeld" }),
  held: pick("What it does with someone in its grip", { "holds on": "stays with that one, whoever else is hitting it (needs a way to grab)", "lets go": "a grip is nothing special to it, or it has none", ...silent("it lets go") }, { needs: ANY, line: "fallenAndHeld" }),
  givesUp: pick("When it gives up: how much it takes", { never: "nothing makes it", "only when alone and badly hurt": "its last friend must be gone and it must be badly hurt", "when badly hurt and most of its side is gone": "both must have come about", "when badly hurt": "its own wounds decide, whatever becomes of the others", "when half its side is gone": "numbers decide: brave while they are many", "when the fight turns": "either will do: its own bad wounds or half its side gone", "at the first hard blow": "one real wound and it is off", ...silent("what is usual for its kind is played") }, { needs: ANY, line: "givesUp" }),
  alsoGivesUp: pick("What else weighs on it (only if the entry says so)", { "its leader falls": "nobody is left to follow or to fear", "nothing it tries works": "turn after turn without a success", "its prize slips free": "the one it held got away", "it has its meal": "it has what it came for", "half its side is gone": "numbers decide too, whatever its own wounds", "it is the last one up": "none of its own is left" }, { list: [0, 3], line: "givesUp" }),
  cornered: pick("What it does when it would give up and has no way out", { "never yields": "fights on and asks for no mercy, whatever the others do", "fights on": "fights on, but may lay down its arms when most of its side is gone (if it can speak)", "makes a last stand": "throws itself at the nearest with all it has", yields: "asks for mercy (needs a language)", "yields rather than run": "it asks for terms and doesn't run, though it could: once about half its side is gone, or it is badly hurt with a foe beside it, unless half its foes are down (needs a language; stands in place of what `givesUp` weighs)", "yields, but not before its leader": "not while its leader watches", "yields, but not before its own": "not while one of its own still stands", ...silent("what is usual for its kind is played") }, { needs: ["animal", ...WITS], line: "givesUp" }),
  leader: pick("What an order is worth to it", { "knows no leader": "for the Disciplines none and pack", "obeys while it suits": "for loose: its own mind wins when the two pull apart", "obeys for a while": "for loose: an order holds it for a round or two", "obeys out of fear": "for loose: it fears a stronger leader and does as told", "obeys a stronger one grudgingly": "for loose: a little more than it likes, while it must", obeys: "for trained and drilled", ...silent("what its Discipline says is played") }, { needs: WITS, line: "underALeader" }),
  leaderFalls: pick("What becomes of the band when its leader falls", { "the next takes over": "somebody else gives the orders at once", "each for itself": "the band falls apart", ...silent("what its Discipline says is played") }, { line: "underALeader" }),
  lost: pick("What it does when it has lost sight of everyone", { follows: "goes looking", waits: "stays where it is", "goes back": "returns to its post (needs `post`)" }, { needs: ANY }),
  post: pick("How far the place it guards reaches", { "the spot itself": "it hardly moves from it", "the ground around it": "some steps round it", "the whole place": "a hall, a yard, a den" }, {}),
  ownSide: pick("Its own side in the way of its powers", { "spares them": "it won't hurt its friends", "doesn't care": "it hurts whoever is there" }, {}),
  mistakes: pick("Named mistakes", { ...Object.fromEntries(MISTAKES.map(m => [m.name, m.looks.split(" Used by")[0]])) }, { list: [0, 7], ever: { prone: "it is given to this one", never: "it never makes this one" } }),
  afterFleeing: pick("What it does after it has fled", { "gone for good": "it is not seen again", "comes back when it can": "healed or in better odds it returns", "fetches others": "it comes back with more of its own", "lurks and follows": "it stays near and waits for its chance" }, { line: "givesUp" })
};
/** At whom a "uses a power" goes. */
export const ON = { anyone: "whoever it reaches", "not frightened": "somebody who isn't frightened yet", frightened: "somebody who is frightened already" };
/** Of `wants` only these change what the brain does; the rest is kept for the reader and for later. */
export const WANTS_PLAYED = ["a meal", "feeding", "its place kept", "to be left alone", "sport"];
export const ALWAYS = ["bring down", "seize", "shoot or cast", "guard its place"];

export const slugOf = s => String(s ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const text = v => typeof v === "string" ? v.trim() : "", list = v => Array.isArray(v) ? v : [], object = v => v && typeof v === "object" && !Array.isArray(v);
/** Every piece of the words, as [where it stands, the piece]. */
export function pieces(d) {
  const w = object(d?.words) ? d.words : {}, out = Object.keys(LINES).filter(k => text(w[k])).map(k => [LINES[k][0], w[k]]); list(w.seen).forEach(s => text(s) && out.push([SEEN[0], s]));
  for (const b of list(w.playsBadly)) for (const k of ["fact", "cause"]) if (text(b?.[k])) out.push([BADLY[0], b[k]]); return out;
}
/** The picks alone, without their sentences: { mind: "animal", goesFor: ["hurt", ...], ways: [{ is, with, on }], mistakes: [{ is, ever }], ... }. */
export const picks = d => Object.fromEntries(Object.entries(d.plays).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => k === "ways" || k === "mistakes" ? (({ from, ...r }) => r)(x) : x.is) : v.is]));

const words = s => s.split(/\s+/).filter(Boolean).length, quoted = l => l.map(x => `"${x}"`).join(", "), trim = s => s.trim().replace(/[.;,]$/, "");
/** Is a piece of text there word for word, and not from the middle of a word? */
function standsIn(whole, part) { for (let k = whole.indexOf(part); k >= 0; k = whole.indexOf(part, k + 1)) if (!/[\p{L}\p{N}]/u.test(whole[k - 1] ?? "") && !/[\p{L}\p{N}]/u.test(whole[k + part.length] ?? "")) return true; return false; }
/** What is wrong with a draft on its own, before anyone looks at its card: a plain reason each. Nothing: its form is right. */
export function shapeOf(d) {
  const bad = []; if (!object(d)) return ["It isn't one JSON object."]; const no = t => bad.push(t);
  for (const k of Object.keys(d)) if (!["schema", "name", "words", "sure", "plays", "lacks"].includes(k)) no(`There is no part called "${k}".`); if (d.schema !== SCHEMA) no(`schema must be ${SCHEMA}.`); if (!text(d.name)) no("It has no name.");
  if (!object(d.words)) no("It has no words."); if (!object(d.sure)) no("It doesn't say how sure each line is (sure)."); if (!object(d.plays)) no("It has no plays."); if (bad.some(b => /^It (has no (words|plays)|doesn't say)/.test(b))) return bad;
  for (const k of Object.keys(d.words)) if (!LINES[k] && k !== "seen" && k !== "playsBadly") no(`words: there is no line called "${k}".`);
  for (const [k, [title, cap]] of Object.entries(LINES)) { const t = d.words[k]; if (typeof t !== "string" || !t.trim()) { if (k !== "notes" || t !== undefined && t !== "") no(`${title} (words.${k}) is missing.`); continue; } if (t.length > cap) no(`${title} is ${t.length} characters long; the cap is ${cap}.`); if (!Object.hasOwn(SURE, d.sure[k] ?? "")) no(`sure.${k} is "${d.sure[k] ?? ""}"; it takes ${quoted(Object.keys(SURE))}.`); }
  for (const k of Object.keys(d.sure)) if (!LINES[k]) no(`sure: there is no line called "${k}".`);
  const seen = d.words.seen, badly = d.words.playsBadly; if (!Array.isArray(seen) || seen.length < SEEN[1] || seen.length > SEEN[2] || seen.some(s => !text(s))) no(`${SEEN[0]} (words.seen) takes ${SEEN[1]} to ${SEEN[2]} sentences.`); else for (const s of seen) if (s.length > SEEN[3]) no(`${SEEN[0]}: a piece is ${s.length} characters long; the cap is ${SEEN[3]}.`);
  if (!Array.isArray(badly) || badly.length < BADLY[1] || badly.length > BADLY[2] || badly.some(b => !text(b?.fact) || !text(b?.cause))) no(`${BADLY[0]} (words.playsBadly) takes ${BADLY[1]} to ${BADLY[2]} pieces, each with a fact and a cause.`); else for (const b of badly) for (const s of [b.fact, b.cause]) if (s.length > BADLY[3]) no(`${BADLY[0]}: a piece is ${s.length} characters long; the cap is ${BADLY[3]}.`);
  if (d.lacks !== undefined && (!Array.isArray(d.lacks) || d.lacks.some(x => !text(x) || x.length > 240))) no("lacks takes a list of sentences of at most 240 characters.");
  /* the picks */
  const all = pieces(d).map(p => p[1]), P = d.plays, one = (k, v, at) => {
    const f = PLAYS[k]; if (!object(v)) return no(`${at} must be { "is": ..., "from": ... }.`); for (const x of Object.keys(v)) if (!["is", "from", ...(k === "ways" ? ["with", "on"] : []), ...(k === "mistakes" ? ["ever"] : [])].includes(x)) no(`${at}: there is no "${x}" here.`);
    if (!Object.hasOwn(f.words, String(v.is))) no(`${at}: "${v.is}" is not one of its words (${quoted(Object.keys(f.words))}).`);
    if (!text(v.from)) no(`${at} has no sentence it was read from (from).`); else { const q = all.filter(t => standsIn(t, v.from.trim())); if (!q.length) no(`${at}: its sentence isn't in the words, word for word: "${v.from}".`); else if (words(v.from) < 3 && !q.some(t => trim(t) === trim(v.from))) no(`${at}: "${v.from}" is too short to show where it was read; give the whole piece.`); }
    if (k === "ways") { if (f.with.includes(v.is) && !text(v.with)) no(`${at}: "${v.is}" needs a name in \`with\`.`); if (v.with !== undefined && !f.with.includes(v.is)) no(`${at}: "${v.is}" takes no \`with\`.`); if (v.is === "uses a power" ? !Object.hasOwn(ON, v.on ?? "") : v.on !== undefined) no(`${at}: ${v.is === "uses a power" ? `\`on\` takes ${quoted(Object.keys(ON))}` : `"${v.is}" takes no \`on\``}.`); }
    if (k === "mistakes" && !Object.hasOwn(f.ever, v.ever ?? "")) no(`${at}: \`ever\` takes ${quoted(Object.keys(f.ever))}.`); };
  for (const [k, v] of Object.entries(P)) { const f = PLAYS[k]; if (!f) { no(`plays: there is no field called "${k}".`); continue; } if (!f.list) { one(k, v, k); continue; } if (!Array.isArray(v)) { no(`${k} takes a list.`); continue; } if (v.length < f.list[0] || v.length > f.list[1]) no(`${k} takes ${f.list[0]} to ${f.list[1]} entries, not ${v.length}.`); v.forEach((x, n) => one(k, x, `${k} ${n + 1}`));
    const said = v.map(x => `${x?.is}|${x?.with ?? ""}`); if (new Set(said).size < said.length) no(`${k} names the same thing twice.`); }
  const mind = P.mind?.is; for (const [k, f] of Object.entries(PLAYS)) if (P[k] === undefined && f.needs && (MINDS.includes(mind) ? f.needs.includes(mind) : f.needs.length === ANY.length)) no(`${k} is missing: ${MINDS.includes(mind) && f.needs.length < ANY.length ? `a creature with the Mind "${mind}" needs it` : "every creature needs it"}.`);
  if (bad.length) return bad;   /* what follows reads the picks */
  return [...bad, ...atOdds(d)];
}
/** What a draft says against itself. */
function atOdds(d) {
  const p = picks(d), bad = [], no = t => bad.push(t), about = p.about, last = about.at(-1), held = new Set(p.ways?.map(w => w.is) ?? []), also = p.alsoGivesUp ?? [], brute = p.mind === "mindless" || p.mind === "animal", yields = /^yields/.test(p.cornered ?? "");
  /* a line that says the entry is silent, and a pick that knows better */
  for (const [k, f] of Object.entries(PLAYS)) if (f.line && d.sure[f.line] === SILENT && f.words[SILENT] && p[k] !== undefined && p[k] !== SILENT && !(k === "held" && p[k] === "lets go")) no(`${LINES[f.line][0]} says the entry is silent, but ${k} is "${p[k]}": pick "${SILENT}".`);
  if (!ALWAYS.includes(last) || about.slice(0, -1).some(a => ALWAYS.includes(a))) no(`about must end with one of ${quoted(ALWAYS)}, and hold only one of them.`); if (last === "guard its place" && about.length > 1) no("about: \"guard its place\" stands alone.");
  if ((last === "guard its place") !== (p.post !== undefined)) no(p.post === undefined ? "It guards its place, but post doesn't say how far that reaches." : "It has a post, but about isn't \"guard its place\"."); if (p.lost === "goes back" && p.post === undefined) no("lost is \"goes back\", but it has no post.");
  if (about.some(a => /^feed/.test(a)) !== (p.wants === "feeding")) no(p.wants === "feeding" ? "It wants feeding, but nothing in about feeds." : "about says it feeds, but wants isn't \"feeding\"."); if ((p.fallen === "feeds") !== (p.wants === "feeding")) no(`fallen is "${p.fallen}", but wants is "${p.wants}": one that feeds on the fallen wants feeding.`);
  if (about.includes("guard its meal") && p.wants !== "a meal") no("about says it guards its meal, but wants isn't \"a meal\"."); if (about.includes("answer a challenge") && last !== "shoot or cast") no("\"answer a challenge\" is for one that shoots or casts; for others goesFor \"hurter\" says it.");
  if (about.includes("hold the line") && ["none", "pack"].includes(p.discipline)) no(`It holds a line, but its Discipline is "${p.discipline}".`);
  if (p.mind === "mindless") { if (yields) no("Mindless, but it yields."); if (!["never", SILENT].includes(p.givesUp)) no("Mindless, but it gives up."); if (p.discipline !== "none") no("Mindless, but its Discipline isn't none."); }
  if (p.mind === "animal") { if (yields) no("An animal, but it yields: it has no words for that."); if (!["none", "pack"].includes(p.discipline)) no(`An animal, but its Discipline is "${p.discipline}": it takes no orders.`); }
  if (p.givesUp === "never") { if (yields) no("It never gives up, but it yields."); if (p.afterFleeing) no("It never gives up, but afterFleeing says what it does once it has fled."); if (also.length) no("It never gives up, but alsoGivesUp names a reason."); for (const [at, s] of flees(d)) no(`It never gives up, but ${at} says: "${s}".`); }
  else if (p.givesUp !== SILENT && /^(it )?never( gives up)?$/i.test(trim(d.words.givesUp))) no(`Gives up says never, but givesUp is "${p.givesUp}".`); if (p.givesUp === SILENT && also.length) no("givesUp says the entry is silent, but alsoGivesUp names a reason.");
  if (also.includes("its leader falls") && ["none", "pack"].includes(p.discipline)) no(`Its leader's fall weighs on it, but its Discipline is "${p.discipline}": it has no leader.`); if (also.includes("its prize slips free") && p.held !== "holds on") no("Its prize slips free, but held isn't \"holds on\".");
  const obeys = { none: ["knows no leader"], pack: ["knows no leader"], loose: ["obeys while it suits", "obeys for a while", "obeys out of fear", "obeys a stronger one grudgingly"], trained: ["obeys"], drilled: ["obeys"] }[p.discipline]; if (p.leader && p.leader !== SILENT && !obeys.includes(p.leader)) no(`leader is "${p.leader}", which doesn't go with the Discipline "${p.discipline}" (${quoted(obeys)}).`);
  if (p.leaderFalls && p.leaderFalls !== SILENT && ["none", "pack"].includes(p.discipline)) no(`leaderFalls is "${p.leaderFalls}", but its Discipline is "${p.discipline}": it has no leader.`);
  if (held.has("close weapon") && !["until a foe is beside it", "until its friends are close"].includes(p.shoots)) no("A close weapon goes with one that shoots until a foe is beside it."); if (held.has("charges in") && ["until a foe is beside it", "until its friends are close"].includes(p.shoots)) no(`It charges in, but it shoots "${p.shoots}".`); if (held.has("charges in") && last === "shoot or cast") no("It charges in, but about says it shoots or casts from afar.");
  for (const m of p.mistakes ?? []) { const r = MISTAKES.find(x => x.name === m.is); if (m.ever !== "prone") continue; if (!r.minds.includes(p.mind)) no(`It is prone to ${m.is}, which a creature with the Mind "${p.mind}" can't make (${r.minds.join(", ") || "none"} can).`); else if (!r.disciplines.includes(p.discipline)) no(`It is prone to ${m.is}, which the Discipline "${p.discipline}" rules out.`); if (m.is === "cruelty" && p.fallen !== "keeps hitting") no("It is prone to cruelty, but fallen isn't \"keeps hitting\"."); if (m.is === "chasing" && p.lost !== "follows") no("It is prone to chasing, but once it has lost sight of someone it doesn't follow."); }
  if (brute) for (const [at, s] of said(d, /\b(speaks?|talks?|shouts?|taunts?|bargains?|begs?|parleys?|negotiates?|orders? (?:the|its|them))\b/i)) no(`${p.mind === "animal" ? "An animal" : "Mindless"}, but ${at} has it speak: "${s}".`);
  return bad;
}
/** The clauses of the words in which it does something a pattern names, and isn't said not to. lines: only these. */
export function said(d, pattern, lines = null) {
  const out = []; for (const [at, t] of pieces(d)) { if (lines && !lines.includes(at)) continue; for (const s of t.split(/(?<=[.;:!?])\s+/)) { const m = pattern.exec(s); if (m && !/\b(?:never|not|no|nor|nobody|none|nothing|neither|without|cannot|\w+n[’']t|rather than|instead of|whoever|who|those|one that|a foe|foes|someone|the others|heroes?|prey|victims?)\b/i.test(s.slice(0, m.index))) out.push([at, s.trim()]); } } return out;
}
const flees = d => [...said(d, /\b(flees?|runs?|retreats?|bolts?|withdraws?|leaves|escapes?|gives? up|surrenders?|yields?|breaks off|until|when|unless)\b/i, [LINES.givesUp[0]]), ...said(d, /\b(flees|runs away|retreats|gives up|surrenders|yields|breaks off)\b/i, [LINES.notes[0], LINES.alone[0], LINES.wants[0], SEEN[0]])];
