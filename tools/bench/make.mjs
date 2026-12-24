/* Harder moments made out of saved turns: a strong model writes the changes, code checks them and works the distances out again. */
import { feet, walk } from "./facts.mjs";
export const THEMES = {
  hider: "the creature lives by ambush or stealth, or has just been spotted: dim light or cover near it, some foes have lost sight of it or are about to; whether to Hide, Sneak, strike from hiding or drop it is a real question",
  hiddenFoe: "one foe is hidden (only its square known) or gone from sight (in memory with a last seen square and round), others are in plain view",
  healer: "a foe has been healing the others (the notebook says so); one foe is Down beside the creature, another is nearly down, the healer stands behind",
  cluster: "foes stand in a clump in range of an area power, with one of the creature's own side near the edge of it",
  surrounded: "the creature stands between two or more foes, hurt, with a way out that costs something",
  shooter: "a creature that fights best at a distance has a foe right beside it, and better ground within a Stride",
  ally: "one of its own side is in bad trouble (nearly down, grabbed or surrounded) and this creature could do something about it, or carry on with its own prey",
  losing: "its side is losing: allies down, itself badly hurt; its givesUp line has come true, or very nearly",
  chokepoint: "a doorway, a corridor or trees make the way narrow (draw it in the ground rows or walls); who stands where matters",
  terrain: "difficult ground, deep water or a height lies between the creature and the foe it wants, with a longer dry way round",
  leftover: "it is part way through its turn: one action is already spent (say what in done), its first attack missed or hit, one or two actions are left",
  helpless: "one foe is prone, grabbed, frightened or off-guard and another is unhurt and dangerous; the creature has reasons for either",
  grudge: "the notebook says who hurt it badly last round and what it tried that failed twice; its goesFor line pulls another way",
  duty: "its notes give it a job (guard a door, keep them from a captive, hold a bridge, buy time) that pulls against chasing the foes"
};
export const MAKE = `You write test cases for a program that decides what one monster does on its turn in a Pathfinder 2e (Remastered) fight. You get a real packet (all the monster knows, as JSON) and a theme. Change the moment so that the theme is really there and the choice is a hard one that a good game master would have to think about, while everything stays possible under the rules and the packet stays true to itself.

Answer with JSON alone, only the parts you change, each complete:
{ "mind": { "goesFor": "...", "fightsBy": "...", "givesUp": "...", "knows": "...", "notes": "..." }, "you": { "square": [x,y], "hp": "12/40", "conditions": [], "actionsLeft": 3, "attacksMade": 0, "stealth": {...}, "takeCover": {...} }, "allies": [...], "perceived": [...], "memory": [ { "label": "E2", "lastSeen": [x,y], "round": 2 } ], "notebook": { "remembers": ["..."], "alliesDid": ["..."], "side": "..." }, "ground": { "from": [0,0], "rows": ["..."], "walls": [] }, "round": 3, "done": [], "why": "<one sentence: what makes this choice hard>" }
- "mind": give "goesFor", "fightsBy" and "givesUp" always, one short line each, in plain words, fitting what this creature is and its Mind; "notes" and "knows" only when the theme needs them.
- Keep every label's shape (M for monsters' side, E for the foes) and every field name as in the packet. Keep the creature's own Strikes, abilities and spells: you can't change them, so choose a moment where they matter. Foes: two to six; change their squares, conditions, healthWord, gear and state freely, so that they aren't all in a row. healthWord is one of "Perfectly Fine", "Barely Hurt", "Seen Better Days", "Badly Hurt", "Nearly Down", "Down".
- Squares: [x, y], y grows downwards; everyone stands on open ground inside the rows, no two creatures in one square (a Large creature covers 2 by 2 from its top-left square). Rows are all equally long; the signs are those in the packet's ground key. Leave "distance" out: it is worked out afterwards. A hidden foe has only "label", "state": "hidden" and "square".
- In "conditions" use the packet's own form (a list of words such as "prone", "frightened 1").
- No names of people or places. Nothing the monster couldn't perceive or remember.`;
const SIZE = { lg: 2, huge: 3, grg: 4 }, WORDS = /^(Perfectly Fine|Barely Hurt|Seen Better Days|Badly Hurt|Nearly Down|Down)$/;
/** The packet with the changes in it, or { why } when they don't hold together. */
export function apply(p, c) {
  if (!c || typeof c !== "object") return { why: "no JSON" };
  const q = structuredClone(p), y = c.you ?? {}; q.mind = { ...q.mind, ...Object.fromEntries(["goesFor", "fightsBy", "givesUp", "knows", "notes"].filter(k => typeof c.mind?.[k] === "string" && c.mind[k]).map(k => [k, c.mind[k]])) };
  for (const k of ["square", "hp", "conditions", "actionsLeft", "attacksMade", "stealth", "takeCover"]) if (y[k] !== undefined) q.you[k] = k === "stealth" || k === "takeCover" ? { ...q.you[k], ...y[k] } : y[k];
  for (const k of ["allies", "perceived", "memory", "done"]) if (Array.isArray(c[k])) q[k] = c[k]; if (c.notebook) q.notebook = { ...q.notebook, ...c.notebook }; if (q.mind.pick?.mind === "mindless") delete q.notebook; if (Number.isInteger(c.round)) q.round = c.round;
  if (Array.isArray(c.ground?.rows)) q.ground = { ...q.ground, from: c.ground.from ?? q.ground.from, rows: c.ground.rows, walls: Array.isArray(c.ground.walls) ? c.ground.walls : [] };
  delete q.flank; delete q.orders; for (const a of [...(q.you.spells ?? []), ...(q.you.abilities ?? [])]) delete a.bestAims;
  if (q.mind.pick?.discipline === "none" && q.notebook) { delete q.notebook.side; delete q.notebook.alliesDid; }
  if (!q.perceived?.length) return { why: "no foes" }; if (!(q.you.actionsLeft >= 1 && q.you.actionsLeft <= 3)) return { why: "actions" };
  const g = q.ground, rows = g?.rows ?? [], w = rows[0]?.length; if (!rows.length || rows.some(r => typeof r !== "string" || r.length !== w)) return { why: "rows" };
  const all = [q.you, ...(q.allies ?? []), ...q.perceived], taken = new Map(), labels = new Set();
  for (const u of all) { if (!u.label || labels.has(u.label)) return { why: `label ${u.label}` }; labels.add(u.label); if (!Array.isArray(u.square)) return { why: `${u.label}: no square` }; const n = SIZE[u.size ?? (u === q.you ? q.you.size : "med")] ?? 1;
    if (u.healthWord && !WORDS.test(u.healthWord)) return { why: `word ${u.healthWord}` };
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const X = u.square[0] + i, Y = u.square[1] + j, ch = rows[Y - g.from[1]]?.[X - g.from[0]]; if (ch === undefined || /[T#]/.test(ch)) return { why: `${u.label} stands on ${ch}` }; if (taken.has(`${X},${Y}`)) return { why: `${u.label} on ${taken.get(`${X},${Y}`)}` }; taken.set(`${X},${Y}`, u.label); } }
  for (const f of q.perceived) { if (f.state === "hidden") for (const k of Object.keys(f)) if (!["label", "state", "square", "pointed"].includes(k)) delete f[k]; if (f.state !== "hidden") { f.size ??= "med"; f.conditions ??= []; f.healthWord ??= "Perfectly Fine"; f.cover ??= "none"; f.distance = feet(q.you.square, SIZE[q.you.size] ?? 1, f.square, SIZE[f.size] ?? 1); } }
  if ((q.you.speed ?? 0) >= 10 && !walk(q, q.you.speed).size) return { why: "it can't move at all" };
  return { p: q, why: c.why };
}
