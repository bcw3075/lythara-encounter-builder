/* Angel's look at who starts in which room of a place with rooms and floors: the ask, the prompt and the answer made safe. The bridge's worker carries
   it as it carries a room pick (room.mjs, roomask.mjs). Pure: runs in Node for the unit tests. */
import { partOf } from "./posts.mjs";
import { takes } from "./building.mjs";

export const PLACE_PROMPT = `You help a Pathfinder 2e game master build encounters in Foundry VTT. A builder is about to place a group of creatures in a building with several rooms, perhaps on several floors, and asks you who starts in which room.

You get the brief (the scene, what the creatures are doing here and want, the mood), each creature (its id, name, role, how it starts: alert, hidden, unaware or asleep; the leader is marked), the rooms (number, name, floor, size in squares, clear squares, the most creatures it holds well, beds, walking feet from where the party comes in, the share of it in the party's first view, the rooms its doors lead to, whether the party starts in it, whether it is outside, whether it is closed off (a cell, a pit: put nobody there), and the ids too big to get in), the builder's own choice for each creature, and a picture of every floor: walls in red, doors in orange, each room's number in a circle, where the party comes in in blue.

Put each creature where it would really be, given what they are doing: people at their ease by the fire and the tables, a leader in a room of their own, sleepers in rooms with beds, a guard by what is guarded, animals in the stable, an ambush where the party must pass. It must still be one fight: everyone awake starts within about 60 feet of walking of the others, so mostly one room and the rooms beside it, and never one lone creature a floor away with no reason. Don't fill a room past what it holds, never use a room for a creature too big for it, and keep creatures that aren't alert out of the party's first view and out of the party's own room. Keep the builder's choice where it is already right. You choose rooms only; the builder finds the squares.

Answer with the JSON alone: {"rooms": {"<creature id>": <room number>, ...every creature...}, "why": "<one or two sentences for the GM on where they are and why, at most 40 words, with no creature called it>"}.`;

/** The ask: b: buildingOf's; creatures: the expanded list; placed: the builder's own plan. `place` marks it as this kind of ask. */
export function placeAsk(brief, b, creatures, placed) {
  const cut = (t, n) => t ? String(t).slice(0, n) : null, sizes = [...new Set(creatures.map(c => c.n))];
  return { place: true, brief: { name: cut(brief.name, 120), scene: cut(brief.beat, 500), doing: cut(brief.doing, 500), want: cut(brief.want, 300), why: cut(brief.why, 300), mood: brief.mood },
    creatures: creatures.map(c => ({ id: c.key, name: c.label, role: partOf(c), starts: c.state, ...(c.leader ? { leader: true } : {}), ...(c.anchor ? { keepsBy: c.anchor } : {}), builderPick: placed.find(p => p.key === c.key)?.room ?? null })),
    rooms: b.rooms.map(r => { const big = sizes.filter(n => !takes(r, n)); return { room: r.n, name: r.name, floor: b.floors[r.floor].name, size: r.size, clear: r.clear, holds: Math.max(1, Math.floor(r.clear / 8)), beds: r.beds, walkFt: r.near, inFirstView: r.seen, doorsTo: [...new Set(r.ways.filter(w => !w.shut).map(w => w.to).filter(n => n != null))], partyStartsHere: r.party, ...(r.outside ? { outside: true } : {}), ...(r.use === "shut" ? { closedOff: true } : {}), tooBigFor: creatures.filter(c => big.includes(c.n)).map(c => c.key) }; }) };
}
const parsed = a => { if (typeof a !== "string") return a; try { return JSON.parse(a); } catch { const i = a.indexOf("{"), j = a.lastIndexOf("}"); try { return i >= 0 && j > i ? JSON.parse(a.slice(i, j + 1)) : null; } catch { return null; } } };
/** Angel's answer made safe: { posts: { key: room number }, why } or { error }. A creature or a room the ask doesn't have, one too big for its room, a closed-off room or the party's own is
    left to the builder; an answer with none left is refused. */
export function cleanPlaceAnswer(a, ask) {
  const o = parsed(a), rooms = o && typeof o === "object" ? o.rooms : null; if (!rooms || typeof rooms !== "object") return { error: 'An answer is {"rooms": {"<creature id>": <room number>}, "why": "<one sentence>"}.' };
  const posts = {};
  for (const c of ask.creatures ?? []) { const n = Number(Object.hasOwn(rooms, c.id) ? rooms[c.id] : NaN), r = (ask.rooms ?? []).find(x => x.room === n); if (r && !(r.tooBigFor ?? []).includes(c.id) && !(r.partyStartsHere && !r.outside) && !r.closedOff) posts[c.id] = n; }
  if (!Object.keys(posts).length) return { error: "None of the rooms in the answer can be used here." };
  return { posts, why: String(o.why ?? "").replace(/\s+/g, " ").trim().slice(0, 320) || "Angel gave no reason." };
}
