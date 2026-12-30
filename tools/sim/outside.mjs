/* The monsters played from outside, one fight, a turn at a time: node tools/sim/outside.mjs --seed 71 --moves FILE [the switches of replay.mjs]
   For measuring the scripted mind against another player (a person, a language model) in the SAME fight: same line-up, same dice, same heroes.
   FILE holds what the outside player has said so far, one line for each time a monster was asked (a line: actions divided by ";"). The fight is played again from
   its start with those lines (the dice are the seed's, so it comes out the same), and stops at the first asking FILE has no line for: what happened since the
   last asking is printed, then what that monster perceives, then what it may say. Add a line to FILE and run again. A line the rules refuse is said so and must
   be replaced (--undo takes the last line away). When the fight ends the result is printed.
   What a monster is shown is what it perceives (the packet's world, packet.mjs): a foe is its label and what it carries and wears, never its class or name; no Armor Class,
   Hit Points or initiative, only how hurt each looks.
   Actions: move X Y (a Stride toward that square, as far as its Speed goes; one square onto plain ground is a Step) · strike WHOM WEAPON · trip WHOM ·
   demoralize WHOM · stand · cover (Take Cover) · script (the scripted mind plays what is left of this turn) · end (does no more this turn). */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { W, H, drawMap } from "./maps.mjs";
import { DO, GOAL, C, atk, attackNumbers, canDemoralize, canHit, canStand, clearPlan, coverOf, dist, flanks, flood, gap, gapTo, has, inHand, leg, pace, playFight, put, putWay, st, standable, up } from "./engine.mjs";
import { think, watched } from "./brains.mjs";
import { natured } from "./intent.mjs";
import { folderFrom, loadAll } from "./natures/all.mjs";
import { knowing } from "./packet.mjs";
import { heroCards, loadCards } from "./cards.mjs";
import { levelFrom, settingsFrom, setUp, tables } from "./lineup.mjs";

const argv = process.argv, flag = n => argv.includes(`--${n}`), word = n => { const k = argv.indexOf(`--${n}`); return k < 0 ? null : argv[k + 1]; };
const seed = Number(word("seed")), file = word("moves");
if (!Number.isSafeInteger(seed) || seed < 0 || !file) { console.error("Say which fight and where the moves are kept: --seed N --moves FILE."); process.exit(1); }
if (flag("undo")) { const l = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean) : []; l.pop(); writeFileSync(file, l.length ? l.join("\n") + "\n" : ""); console.log(`The last line is taken away; ${l.length} left.`); process.exit(0); }
const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n").map(l => l.trim()).filter(Boolean) : [];
let settings = flag("settings") ? settingsFrom(word("settings") ?? "") : null;
if (settings && flag("scenarios")) settings = { ...settings, scenarios: word("scenarios"), scenario: word("scenario"), deaf: flag("deaf"), loose: flag("no-gather"), daylit: flag("daylit"), hold: flag("hold") };
const cards = loadCards(), set0 = setUp(seed, cards, tables(cards, l => heroCards("ordinary", l)), levelFrom(word("level") === null ? null : Number(word("level"))), settings), natures = flag("natures");
const set = natures ? natured(set0, flag("natures-all") ? loadAll(folderFrom()) : null) : set0, rec = [];

class Asked extends Error {}
const tag = j => /\((\w+)\)$/.exec(st.label[j])?.[1] ?? String(j), who = t => { for (let j = 0; j < st.n; j++) if (tag(j).toLowerCase() === String(t).toLowerCase()) return j; return -1; };
const looks = j => st.out[j] ? "down" : st.hp[j] >= st.mx[j] ? "unhurt" : st.hp[j] * 4 > st.mx[j] * 3 ? "scratched" : st.hp[j] * 2 > st.mx[j] ? "hurt" : st.hp[j] * 4 > st.mx[j] ? "badly hurt" : "nearly down";
/* what the record says, with what a monster can't know taken out: a hero's Armor Class, DCs and Hit Points */
const named = t => t.replace(/\b[A-Z][a-z]+ \((E\d+)\)/g, "$1"), veil = t => named(t).replace(/ against (AC|[A-Z][a-z]+ DC|DC) \d+( \([^)]*\))?/g, "").replace(/: (E\d+) -?\d+ -> -?\d+ HP/g, " to $1").replace(/\((\d+) of (\d+) HP, /g, (m, a, b, o, s) => /\bE\d+'s turn $/.test(s.slice(Math.max(0, o - 12), o)) ? "(" : m);
/* nobody is told the others' initiative */
const told = l => l.filter(t => !/: initiative \d+ [+-]/.test(t)).map(veil);
const wears = (i, j) => { const g = knows?.packet && gearSeen[j]; return g?.length ? ` (${g.join(", ")})` : ""; }; let gearSeen = {};
let next = 0, shown = 0, turnOf = -1, scriptTurn = -1, asks = 0;

function show(i) {
  const c = st.card[i], out = [], seen = j => !st.dead[j];
  const mark = (x, y) => { for (let j = 0; j < st.n; j++) { if (st.dead[j] || !seen(j) || st.away?.[j]) continue; const n = st.sz[j]; if (x >= st.x[j] && x < st.x[j] + n && y >= st.y[j] && y < st.y[j] + n) return st.side[j] ? tag(j).slice(1) : "ABCDEFGH"[Number(tag(j).slice(1)) - 1]; } return null; };
  out.push(`=== ${st.label[i]} is asked (asking ${asks}). It has ${st.left} action${st.left === 1 ? "" : "s"} left this turn${st.attacks ? ` and has already attacked ${st.attacks} time${st.attacks > 1 ? "s" : ""} (the next attack is at ${st.attacks > 1 ? "-10, or -8 with an agile weapon" : "-5, or -4 with an agile weapon"})` : ""}. ===`);
  { const rows = drawMap(st.cells, mark).split("\n"), keep = rows.map((r, y) => /[^#]/.test(r) ? y : -1).filter(y => y >= 0), y0 = keep[0] ?? 0, y1 = keep[keep.length - 1] ?? H - 1; out.push(rows.slice(y0, y1 + 1).map((r, k) => `${String(y0 + k).padStart(2)} ${r}`).join("\n")); out.push(`   ${Array.from({ length: W }, (_, x) => x % 10).join("")}  (columns; tens at 10, 20, 30)`); } out.push(`(digits: monsters M1.., letters: foes, A is E1, B is E2 and so on; . open, "," difficult ground, T trunk, # wall; [column, row] from the top left, counted from 0)`);
  out.push(`You: ${st.label[i]} at [${st.x[i]}, ${st.y[i]}], ${st.hp[i]} of ${st.mx[i]} HP, AC ${c.ac}, Speed ${c.speed} ft (${pace(i)} squares a Stride)${st.prone[i] ? ", PRONE (stand first; -2 to attacks)" : ""}${has(i, C.FRIGHTENED) ? `, frightened ${has(i, C.FRIGHTENED)}` : ""}${st.took[i] ? ", has Taken Cover" : ""}.`);
  out.push(`Your weapons: ${c.strikes.map(s => `${s.name.toLowerCase().split(" ")[0]} (+${s.bonus}, ${s.parts.map(p => `${p.n}d${p.d}${p.flat ? `+${p.flat}` : ""}`).join("+")}${s.ranged ? `, range ${s.inc || s.max} ft${s.inc ? " increments" : ""}` : `, reach ${s.reach} ft`}${s.agile ? ", agile" : ""}${s.traits.includes("trip") ? ", trip" : ""}${s.cost > 1 ? `, ${s.cost} actions` : ""}${s.deadlyD ? `, deadly d${s.deadlyD}` : ""}${s.stab ? ", +1 damage to an off-guard target" : ""}${inHand(i, s) ? "" : ", NOT usable now"})`).join("; ")}.${c.intimidation !== null ? ` Can Demoralize (Intimidation +${c.intimidation}, within 30 ft).` : ""}${c.areas?.length || c.heal ? " It also has spells or songs: say \"script\" to let the scripted mind play this turn with them." : ""}`);
  out.push("Your side:"); for (let j = 0; j < st.n; j++) if (j !== i && st.side[j] === st.side[i] && !st.dead[j] && !st.away?.[j]) out.push(`  ${st.label[j]} at [${st.x[j]}, ${st.y[j]}], ${looks(j)}${st.prone[j] && !st.out[j] ? ", prone" : ""}, ${gap(i, j)} ft from you.`);
  out.push("The foes you perceive:");
  for (let j = 0; j < st.n; j++) { if (st.side[j] === st.side[i] || st.dead[j]) continue; const T = st.card[j], bits = [`${tag(j)}${wears(i, j)} at [${st.x[j]}, ${st.y[j]}]`, looks(j), `${gap(i, j)} ft from you`]; if (st.prone[j] && !st.out[j]) bits.push("prone (off-guard)"); if (st.seen[j] && st.react[j]) bits.push("seen to strike those who move or shoot within its reach"); if (T.role === "healer") bits.push("seen healing");
    if (up(j)) { const hits = c.strikes.filter(s => inHand(i, s) && canHit(i, s, j, st.x[i], st.y[i])).map(s => { attackNumbers(i, s, j, st.x[i], st.y[i], st.attacks); const cov = coverOf(i, st.x[i], st.y[i], j); return `${s.name.toLowerCase().split(" ")[0]} at ${atk.bonus >= 0 ? "+" : ""}${atk.bonus}${atk.range ? ` (range ${atk.range})` : ""}${atk.off ? ", target off-guard to you (-2 AC)" : ""}${cov >= 2 ? ", target has cover (+2 AC)" : cov === 1 ? ", lesser cover (+1 AC)" : ""}`; }); bits.push(hits.length ? `from here: ${hits.join("; ")}` : "no attack reaches from here");
      /* squares one move away from which a hand-to-hand blow would flank it */
      flood(i, st.x[i], st.y[i], st.diag, pace(i), GOAL.NONE); const fl = []; for (let y = 0; y < H && fl.length < 4; y++) for (let x = 0; x < W && fl.length < 4; x++) { const d = Math.min(dist[(y * W + x) * 2], dist[(y * W + x) * 2 + 1]); if (d > pace(i) || !standable(i, x, y) && !(x === st.x[i] && y === st.y[i])) continue; if (c.strikes.some(s => !s.ranged && !s.spell && gapTo(i, x, y, j, s.reach) <= s.reach) && flanks(i, x, y, j)) fl.push(`[${x}, ${y}]`); } if (fl.length) bits.push(`flanking squares within one move: ${fl.join(" ")}`); }
    out.push(`  ${bits.join(", ")}.`); }
  if (watched(i, st.x[i], st.y[i])) out.push("Careful: you stand within the reach of a foe seen to strike those who move away or shoot beside it. A Step (one square) does not provoke; a longer move does.");
  out.push(`Say up to ${st.left} action${st.left === 1 ? "" : "s"}, divided by ";": move X Y | strike E# WEAPON | trip E# | demoralize E# | stand | cover | script | end`);
  return out.join("\n");
}

/* one line of the outside player's, written into the plan; returns null, or why it can't be */
function write(i, line) {
  const c = st.card[i]; let x = st.x[i], y = st.y[i], par = st.diag, left = st.left, attacks = st.attacks, prone = !!st.prone[i];
  for (const raw of line.split(";").map(s => s.trim()).filter(Boolean)) {
    const [verb, a, b] = raw.toLowerCase().split(/\s+/); if (verb === "end") break; if (verb === "script") { if (st.pn) return "\"script\" must be the whole line: the scripted mind plays everything left of the turn"; scriptTurn = st.turns; return think(i), null; }
    if (verb === "stand") { if (!prone || !canStand(i)) return "it is not prone, or can't stand"; if (left < 1) break; put(DO.STAND); prone = false; left--; continue; }
    if (verb === "cover") { if (left < 1) break; put(DO.COVER); left--; continue; }
    if (verb === "move") { const tx = Number(a), ty = Number(b); if (!Number.isInteger(tx) || !Number.isInteger(ty) || tx < 0 || ty < 0 || tx >= W || ty >= H) return `"${raw}": no such square`; if (prone) return `"${raw}": it is prone: stand first`; if (left < 1) break;
      flood(i, x, y, par, 999, GOAL.NONE); const s0 = (ty * W + tx) * 2, s = dist[s0] <= dist[s0 + 1] ? s0 : s0 + 1; if (dist[s] >= 32767) return `"${raw}": no way there`; if (dist[s] === 0) continue; const pn = st.pn; putWay(i, s, 1); if (st.pn === pn) return `"${raw}": it can't end a move anywhere along that way (friends stand on it?)`; x = leg.x; y = leg.y; par = leg.par; left--; continue; }
    const t = who(a ?? ""); if (t < 0 || st.side[t] === st.side[i] || st.dead[t]) return `"${raw}": no such foe in sight`;
    if (verb === "strike") { const k = c.strikes.findIndex(s => s.name.toLowerCase().startsWith(b ?? "\u0000")), s = c.strikes[k]; if (!s) return `"${raw}": no such weapon (say its first word)`; if (!inHand(i, s)) return `"${raw}": that weapon can't be used now`; if (left < s.cost) break; if (!canHit(i, s, t, x, y)) return `"${raw}": ${tag(t)} can't be reached with it from [${x}, ${y}]`; put(DO.STRIKE, k, t); left -= s.cost; attacks++; continue; }
    if (verb === "trip") { const k = c.strikes.findIndex(s => !s.ranged && s.traits.includes("trip") && inHand(i, s)); if (k < 0) return `"${raw}": it has no trip weapon`; if (gapTo(i, x, y, t, c.strikes[k].reach) > c.strikes[k].reach) return `"${raw}": out of reach from [${x}, ${y}]`; if (left < 1) break; put(DO.TRIP, k, t); left--; attacks++; continue; }
    if (verb === "demoralize") { if (c.intimidation === null) return `"${raw}": it can't Demoralize`; if (x === st.x[i] && y === st.y[i] && !canDemoralize(i, t)) return `"${raw}": not possible on that one now (too far, or tried already)`; if (left < 1) break; put(DO.DEMORALIZE, t); left--; continue; }
    return `"${raw}": not an action this tool knows`;
  }
  if (left > 0 && !/(^|;)\s*end\s*;?\s*$/i.test(line)) return `it leaves ${left} action${left === 1 ? "" : "s"} unused: say what it does with ${left === 1 ? "it" : "them"}, or close the line with "end"`;
  return null;
}

function mind(i) {
  if (st.side[i] && gearNow) { gearSeen = gearNow; gearNow = null; }
  if (!st.side[i] || has(i, C.FLEEING) || scriptTurn === st.turns && turnOf === i) return think(i);
  if (turnOf !== i || scriptTurn !== st.turns) { turnOf = i; scriptTurn = -1; } asks++;
  if (next >= lines.length) { for (let q = rec.length - 1; q >= 0; q--) if (rec[q].startsWith("  [from outside")) { shown = q; break; } console.log(`${shown ? "Since the last asking:" : "The fight begins:"}\n${told(rec.slice(shown)).join("\n")}`); console.log(`\n${show(i)}`); throw new Asked(); }
  const line = lines[next++]; clearPlan(); const bad = write(i, line); if (bad) { clearPlan(); console.log(`Line ${next} of the moves ("${line}") can't be played: ${bad}.\nIt is taken out of the file: say another.\n`); lines.length = next - 1; next = lines.length; writeFileSync(file, lines.length ? lines.join("\n") + "\n" : ""); console.log(show(i)); throw new Asked(); }
  rec.push(`  [from outside: ${line}]`);
}

/* the packet numbers its foes in the order they are first met, which need not be the record's order: whom it means is asked of the packet's own names */
const labelled = l => { for (let j = 0; j < st.n; j++) if (knows.labelOf(j) === l) return j; return -1; };
let gearNow = null; const knows = flag("packet") ? knowing(mind, { natures, mistakes: flag("mistakes"), bands: flag("bands") }) : null;
try {
  const r = playFight(set, { ...(set.scenario ? { squares: true, thirds: true } : {}), think: knows ? i => { if (st.side[i]) { gearNow = {}; for (const o of knows.packet(i).perceived) gearNow[labelled(o.label)] = o.gear ?? []; } return knows.think(i); } : mind, memory: knows?.memory ?? null, check: null, rec, creatureCover: true, flying: flag("flying") });
  if (flag("all")) console.log(told(rec).join("\n")); else console.log(told(rec.slice(-40)).join("\n"));
  console.log(r.broke ? `\nTHE REFEREE STOPPED THE FIGHT: ${r.broke}. If the last line of the moves caused it, take it away (--undo) and say another.` : `\nTHE FIGHT IS OVER after ${lines.length} lines from outside.`); if (r.broke) process.exitCode = 2;
} catch (e) { if (!(e instanceof Asked)) throw e; }
