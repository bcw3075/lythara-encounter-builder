/* Going in together (0.80.0): what a monster can see of its side's attack this round, so a group doesn't walk in one at a time. Until then the thinker
   could Delay for an ally but was never told who still had a turn, nor who could reach the same foe. Pure: no Foundry here; fight.mjs `togetherFor`
   gathers the creatures. It gives facts and one suggestion; what a creature makes of them is its own nature's business (prompt.mjs). */
import { distanceBetween } from "./move.mjs";

/** A melee attacker at `from` gets to `foe` and still attacks: two moves and its reach, as the crow flies; up to a foe above or below only if it flies. */
const near = (from, foe) => (from.flies || Math.abs((from.elev ?? 0) - (foe.elev ?? 0)) <= (from.reach ?? 5)) && distanceBetween(from, foe) <= 2 * (from.speed ?? 0) + (from.reach ?? 5);
const spot = c => ({ x: c.square[0], y: c.square[1], size: c.size ?? 1, elev: c.elev ?? 0 });
const flat = c => ({ ...c, ...spot(c) });
/** The foes named in its allies' deeds since its last turn ("M2: used Trip on E2; hit E3."): foe label → the allies who went for it. */
export function struckBy(lines = [], foes = []) {
  const out = {};
  for (const line of lines) { const m = /^(\S+): (.*)$/s.exec(String(line ?? "")); if (!m) continue;
    for (const f of foes) if (m[2].split(";").some(d => /^\s*(critically hit|critically missed|hit|missed|used|cast)\b/.test(d) && new RegExp(`\\b${f}\\b`).test(d))) (out[f] ??= []).push(m[1]); }
  return out;
}
/** The packet's `together`, or null when there is nobody to go in with, nobody to go for, or it shares nothing with its side (`shares` false).
    me: { label, square, size, elev, speed, flies, reach, melee }; allies: the same with `able`; foes: { label, square, size, elev, down, inside (it has swallowed them: out of reach of its attacks) }; order: the labels
    still to act this round after it, in order (its own side and the foes it perceives); again: the labels that act before it next round; deeds: its
    notebook's `alliesDid`; blind: the first round, when nobody can know whose turn comes when among the foes (`order` holds none of them then); fresh: its turn has only begun; waited: it has Delayed this round already; open(a, b): no wall between two of these, by the test a Strike is checked with
    (0.86.0: two on either side of a wall stood "beside" each other). */
export function togetherView({ me, allies = [], foes = [], order = [], again = [], deeds = [], shares = true, fresh = true, waited = false, open = null, blind = false } = {}) {
  if (!shares || !me?.square) return null;
  const friends = allies.filter(a => a.able && a.square).map(flat), up = foes.filter(f => f.square && !f.down && !f.inside).map(flat), self = flat(me);
  if (!friends.length || !up.length) return null;
  const isFoe = l => foes.some(f => f.label === l), ahead = [...order, ...again], first = ahead.findIndex(isFoe), soon = blind ? order.slice(0, 1) : first < 0 ? ahead : ahead.slice(0, first), struck = struckBy(deeds, up.map(f => f.label));
  /* blind (0.87.0): a foe may act at any moment, so only the friend right behind it is counted on to be there in time */
  const fighters = friends.filter(a => a.melee !== false);   /* an archer comes to nobody's side: it is no reason to wait */
  const touches = (a, f) => distanceBetween(a, f, { reach: a.reach }) <= a.reach && (open?.(a, f) ?? true);
  const rows = up.map(f => {
    const on = fighters.filter(a => touches(a, f)).map(a => a.label);
    const can = l => !on.includes(l) && fighters.some(a => a.label === l && near(a, f)), coming = order.filter(can), next = [...new Set(soon.filter(can))];
    const by = struck[f.label] ?? [], fights = on.filter(l => by.includes(l)), spent = by.filter(l => !friends.some(a => a.label === l)), mine = near(self, f), feet = distanceBetween(self, f);
    return { label: f.label, on, fights, coming, by, spent, next, mine, feet, inReach: touches(self, f), weight: (mine ? 100 : 0) + 2 * on.length + fights.length + 2 * by.length - spent.length + 2 * next.length + coming.filter(l => !next.includes(l)).length };
  });
  /* what a fallen friend did never outweighs a living one's fight it could join (0.83.0: a dead goblin's miss drew the pack off a foe another was fighting) */
  if (rows.some(r => r.mine && r.fights.length)) for (const r of rows) if (!r.fights.length) r.weight -= r.spent.length;
  rows.sort((a, b) => b.weight - a.weight || a.feet - b.feet || (a.label < b.label ? -1 : 1));
  /* its friends are at one foe and nobody is at the one it could get to: it belongs with them, unless that one already has it in reach */
  const best = rows[0], theirs = !best.on.length && best.spent.length === best.by.length && !best.inReach ? rows.find(r => r.fights.length) ?? rows.find(r => r.on.length) : null, go = theirs ?? best;
  /* a foe that walked up to a friend is in that friend's reach, but nobody is fighting it yet (0.80.1: a goblin ran in to "whom the others are already swarming") */
  const fighting = go.fights, ready = go.on.filter(l => !fighting.includes(l));
  /* a friend who went for it and can't fight beside this one now is on nobody (0.82.0: a thinker counted a dead friend as "already on" the foe); what it did
     still counts for the choice, but half as much as a friend who can go on */
  const gone = go.spent, still = go.by.filter(l => !gone.includes(l));
  const out = { ...(order.length ? { turns: [...order] } : {}), go: go.label, ...(go.mine ? {} : { far: true }), ...(fighting.length ? { on: fighting } : {}), ...(ready.length ? { ready } : {}), ...(still.length ? { struck: still } : {}), ...(gone.length ? { gone } : {}), ...(go.coming.length ? { coming: go.coming } : {}) };
  /* waiting is worth naming only as the turn begins, once a round, for one that fights hand to hand, with no foe already on it to fight and with somebody to
     wait for; without that it is never told it would be alone, or it would hang back round after round for nobody (the review of 0.80.0) */
  if (go.mine && !go.on.length && !go.next.length && me.melee !== false && fresh && !waited && go.coming.length && !rows.some(r => r.inReach)) {
    const after = go.coming[0], foesFirst = order.slice(0, order.indexOf(after)).filter(isFoe); out.alone = true; out.wait = { after, ...(foesFirst.length ? { foesFirst } : {}) }; }
  return out;
}
/** The packet's `together` with the least dangerous square that flanks its own `go` (0.82.0), and the flanking part it stands in: [together, block]. Two
    thinkers read a flank on that very foe in one block and "the foe its side is on" in another, and took neither. The square is always one of
    `block.squares`, where its cost and danger are told: a list full of other foes' squares gives up its last for it. view: `flankView`'s, with `all`. */
export function withFlank(together, view) {
  const block = view?.block ?? null, mine = l => l?.find(x => x.foe === together?.go); if (!together || !block?.squares) return [together, block];
  const has = mine(block.squares), s = has ?? mine(view.all); if (!s) return [together, block];
  return [{ ...together, flank: s.to }, has ? block : { ...block, squares: [...block.squares.slice(0, -1), s] }];
}
