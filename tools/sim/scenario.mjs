/* SCENARIOS (--scenarios FOLDER, with --settings): whole encounters laid out by hand, as a GM prepares one. Where a dice-made fight draws its foes from a budget
   and puts them on one patch of ground, a scenario says who is here, in which groups, where each group is and what it is doing when the party comes
   (on watch at a post, asleep, off duty), which way out the monsters have, and what they guard. Each file also says, before anything is run, which tactic
   it is there to show and what good play looks like: readers judge the turns against that.
   The files (*.scenario.json) are not in this repository: they sit with the boards. One file is
   { id, shows, good: [..], tuning: true | false (false: kept out of the tuning, only looked at), level, party: { size, at: [x, y, w, h] | { in }, cork: { at: [x, y], behind: [x, y, w, h] } (may be left out: the front-liner stands in that opening and stays, the others keep to the ground behind) },
     board: "name of a board in the boards folder"   or   cave: { what boards/cave.mjs takes },
     groups: [{ id, what, in: "chamber or room" | at: [x, y, w, h], cast: [["Creature's name", least, most]], start: "alert" | "asleep" | "unaware" | "hidden", post: true | false, swims: true (it begins in the water), up: feet (one that climbs begins so high on the rock; the place needs a height) }],
     exit: [x, y, w, h] | null (the monsters' way off the board), guard: { what: "den" | "hoard" | "doorway", at: [x, y] } | null }
     noise: [x, y] (optional: a noise heard there before the fight, the heroes' distraction), plan: "what the heroes came with" (optional, only told)
   Dice of its own decide which scenario a seed plays, how many of each there are and where in its group's ground each one stands. */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { Dice } from "./rules.mjs";
import { HARD, MAXW, MAXH, resize } from "./maps.mjs";
import { boardsFrom, boardMap } from "./boards/load.mjs";
import { caveBoard } from "./boards/cave.mjs";

const cache = new Map(), XP = { "-4": 10, "-3": 15, "-2": 20, "-1": 30, 0: 40, 1: 60, 2: 80, 3: 120, 4: 160 }, STARTS = ["alert", "hidden", "unaware", "asleep"];
/** Every scenario under a folder, in a fixed order, each with its board. `only`: just the one with this id. */
export function scenariosFrom(folder, only = null) {
  const key = `${folder}|${only ?? ""}`; if (cache.has(key)) return cache.get(key);
  const files = [], walk = d => { for (const n of readdirSync(d).sort()) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith(".scenario.json")) files.push(p); } }; walk(folder);
  let list = files.map(f => ready(JSON.parse(readFileSync(f, "utf8")), folder)); if (only) list = list.filter(s => s.id === only); if (!list.length) throw new Error(`no scenario${only ? ` called ${only}` : "s"} in ${folder}`);
  cache.set(key, list); return list;
}
/* the board, and each group's ground as a list of free squares */
function ready(sc, folder) {
  for (const k of ["id", "shows", "good", "level", "party", "groups"]) if (sc[k] === undefined) throw new Error(`scenario ${sc.id ?? "?"}: ${k} is missing.`); if (!sc.good.length) throw new Error(`scenario ${sc.id}: say what good play looks like before it is run.`);
  const b = sc.cave ? caveBoard(sc.cave) : boardsFrom(folder).find(x => x.name === sc.board); if (!b) throw new Error(`scenario ${sc.id}: no board called ${sc.board}.`); if (b.w > MAXW || b.h > MAXH) throw new Error(`scenario ${sc.id}: the board is bigger than ${MAXW} by ${MAXH}.`);
  const free = (x, y) => x >= 0 && y >= 0 && x < b.w && y < b.h && +b.cells[y][x] <= HARD, open = (x, y) => free(x, y) && +b.cells[y][x] === 0;
  const ground = g => { let r = g.at; if (!r) { const room = b.rooms.find(o => o.id === g.in) ?? b.rooms.find(o => o.purpose === g.in); if (!room) throw new Error(`scenario ${sc.id}: no room called ${g.in}.`); r = [room.x, room.y, room.w, room.h]; }
    const l = []; for (let y = r[1]; y < r[1] + r[3]; y++) for (let x = r[0]; x < r[0] + r[2]; x++) if (g.swims ? b.wet?.[y * b.w + x] : open(x, y)) l.push([x, y]); return g.up && b.height ? l.filter(([x, y]) => { for (let v = y - 1; v < y + 2; v++) for (let u = x - 1; u < x + 2; u++) if (u >= 0 && v >= 0 && u < b.w && v < b.h && +b.cells[v][u] > HARD) return true; return false; }) : l; };
  const groups = sc.groups.map(g => { if (!STARTS.includes(g.start ?? "alert")) throw new Error(`scenario ${sc.id}: ${g.id} starts "${g.start}"?`); const at = ground(g), most = g.cast.reduce((n, c) => n + c[2], 0); if (at.length < most) throw new Error(`scenario ${sc.id}: ${g.id} has ${at.length} free squares for up to ${most}.`); return { ...g, start: g.start ?? "alert", squares: at }; });
  const party = ground(sc.party); if (party.length < sc.party.size) throw new Error(`scenario ${sc.id}: no room for the party.`);
  const exit = sc.exit ? ground({ at: sc.exit, swims: !!sc.exitSwims }).map(([x, y]) => y * b.w + x) : null; if (sc.exit && !exit.length) throw new Error(`scenario ${sc.id}: the way out is in the rock.`);
  if (sc.guard && !free(...sc.guard.at)) throw new Error(`scenario ${sc.id}: what they guard is in the rock.`);
  /* R4c: everybody can walk to everybody, and to the way out, as the engine walks (no diagonal past a corner of rock; wall lines are not known here, so a board with them is not checked). The first cave's bolt hole and midden hung on such diagonals for a night, and nobody could flee */
  if (!b.segs?.length && party.length) { const seen = new Uint8Array(b.w * b.h), list = [party[0][1] * b.w + party[0][0]]; seen[list[0]] = 1; for (let k = 0; k < list.length; k++) { const x = list[k] % b.w, y = (list[k] - x) / b.w; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy || !free(x + dx, y + dy) || dx && dy && !(free(x + dx, y) && free(x, y + dy))) continue; const q = (y + dy) * b.w + x + dx; if (!seen[q]) { seen[q] = 1; list.push(q); } } }
    for (const g of groups) if (!g.squares.some(([x, y]) => seen[y * b.w + x])) throw new Error(`scenario ${sc.id}: nobody can walk from the party to ${g.id}.`); if (exit && !exit.some(q => seen[q])) throw new Error(`scenario ${sc.id}: nobody can walk to the way out.`); }
  return { ...sc, b, groups, partyAt: party, exitAt: exit };
}
/** The fight a seed plays: one of the scenarios, as a set like lineup's. set.scenario names it; set.setting carries starts (each creature's own) and posts (who stands at one). */
export function scenarioSet(seed, cards, by, on) {
  const list = scenariosFrom(on.scenarios, on.scenario ?? null), d = new Dice(Math.imul(seed, 0x2545F491) ^ 0x4C957F2D), sc = list[d.int(list.length)], t = by[sc.level]; if (!t) throw new Error(`scenario ${sc.id}: no heroes of level ${sc.level}.`);
  const b = sc.b, who = [], index = [], at = [], starts = [], posts = [], ups = [], groupOf = [], taken = new Set(), stand = (l, n = 1) => { if (n === 1) { let p; do p = l[d.int(l.length)]; while (taken.has(p[1] * b.w + p[0])); taken.add(p[1] * b.w + p[0]); return p; }
    /* one wider than a square (a swarm, an ogre): its top left square, with its whole block on the group's ground and free */
    const has = new Set(l.map(([x, y]) => y * b.w + x)), fits = ([x, y]) => { for (let v = y; v < y + n; v++) for (let u = x; u < x + n; u++) if (!has.has(v * b.w + u) || taken.has(v * b.w + u)) return false; return true; }, ok = l.filter(fits); if (!ok.length) throw new Error(`scenario ${sc.id}: no room for one ${n} squares wide.`); const p = ok[d.int(ok.length)]; for (let v = p[1]; v < p[1] + n; v++) for (let u = p[0]; u < p[0] + n; u++) taken.add(v * b.w + u); return p; };
  resize(b.w, b.h); const pick = t.heroes.map((_, k) => k); while (pick.length > sc.party.size) pick.pop();
  for (const k of pick) { who.push(t.heroes[k]); index.push(-1); at.push(sc.party.cork && t.heroes[k].role === "front-liner" ? sc.party.cork.at : stand(sc.partyAt)); starts.push("alert"); posts.push(false); ups.push(0); groupOf.push(null); }
  let xp = 0; for (const g of sc.groups) for (const [name, least, most] of g.cast) { const k = cards.findIndex(c => c.name === name); if (k < 0) throw new Error(`scenario ${sc.id}: no creature called ${name}.`); 
    const n = least + d.int(most - least + 1); for (let j = 0; j < n; j++) { who.push(g.hand ? { ...cards[k], shield: null } : cards[k]); index.push(k); at.push(stand(g.squares, cards[k].side ?? 1)); starts.push(g.start); ups.push(g.up ?? 0); posts.push(typeof g.post === "number" ? g.post : g.post === undefined ? null : !!g.post); groupOf.push(g.id); xp += XP[cards[k].level - sc.level] ?? 0; } }
  const size = pick.length, low = [60, 80, 120, 160].map((v, k) => v + [20, 20, 30, 40][k] * (size - 4)), threat = xp < low[0] ? "trivial" : xp < low[1] ? "low" : xp < low[2] ? "moderate" : xp < low[3] ? "severe" : "extreme";
  const map = { ...boardMap(b, { id: "home", reason: sc.shows, heroes: [0, 0, 0, 0], monsters: [0, 0, 0, 0] }), scenario: sc.id, ...(on.daylit ? { dark: false } : {}), groups: sc.groups.map(g => ({ id: g.id, what: g.what, start: g.start })) };
  const guard = sc.guard ? { what: sc.guard.what, at: sc.guard.at[1] * b.w + sc.guard.at[0], leader: -1 } : null, exit = sc.exitAt ? { sides: [], at: sc.exitAt } : null;
  return { seed, level: sc.level, map, cards: who, at, index, xp, shape: "scenario", threat, scenario: sc.id, groupOf, setting: { ...(sc.corpses ? { corpses: sc.corpses.map(([x, y]) => y * b.w + x) } : {}), ...(sc.snares ? { snares: sc.snares.map(([x, y]) => y * b.w + x) } : {}), ...(sc.party.cork ? { cork: sc.party.cork } : {}), exit, guard, gap: null, start: "alert", starts, posts, ...(ups.some(Boolean) ? { ups } : {}), ...(sc.noise ? { noise: sc.noise[1] * b.w + sc.noise[0] } : {}), hears: !on.deaf, gathers: !on.deaf && (!on.loose || !!on.hold), holds: !!on.hold } };
}
