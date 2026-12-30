/* What a monster too far off to see a foe hears of the fight (0.88.0). A creature's hearing finds a foe's square only so far (`EAR`); beyond that a fight is
   a noise from somewhere, with the friends it knows to be there. Facts only: how a guard, a sleeper, a beast or a chief takes it is the thinker's.
   Pure: no Foundry here. */

/** How far, in feet: hearing alone gives a foe's very square; blows and spells carry in the open; a shout carries; either through a wall that stops sound;
    a kill nobody had time to cry out at; how near a friend is to be in the fight. */
export const EAR = { square: 60, fight: 150, shout: 200, muffled: 60, quiet: 30, beside: 10 };

/** The places a fight has made noise at. cards: [{ at (ms), by, target (token ids), spell }] in order; fell: { id: when } who is down; turnsOf(id): when that creature's
    last turns began. A quiet kill: one that fell to at most two weapon attacks before it had a turn, and never struck or cast itself. Anything else is loud, a spell always.
    Out: [{ id (the token whose place it is), at (the last of it), quiet }]. */
export function noises(cards = [], { fell = {}, turnsOf = () => [] } = {}) {
  const at = new Map(), acted = new Set(cards.map(c => c.by)); for (const c of cards) { const id = c.target ?? c.by, x = at.get(id) ?? { id, at: 0, first: c.at, n: 0, spell: false }; x.n++; x.at = Math.max(x.at, c.at); x.first = Math.min(x.first, c.at); x.spell ||= !!c.spell; at.set(id, x); }
  return [...at.values()].map(x => ({ id: x.id, at: x.at, quiet: !x.spell && !!fell[x.id] && !acted.has(x.id) && x.n <= 2 && !turnsOf(x.id).some(t => t > x.first && t < fell[x.id]) }));
}

/** A foe known by hearing alone from farther off than its square can be told: no more than one it has lost sight of, or never noticed. */
export function earshot(o, known = false) { return o?.by === "hearing" && o.state === "hidden" && o.distance > EAR.square ? { ...o, state: known ? "undetected" : "unnoticed", raw: known ? "undetected" : "unnoticed" } : o; }

const WAYS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
/** The way from one square to another, on a map whose north is up. */
export const wayTo = (a, b) => WAYS[(Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) + 8) % 8];
const near = ft => Math.max(10, Math.round(ft / 10) * 10);

/** The packet's `hears`, or null when it has a foe to deal with (it perceives one), or can't hear.
    o: { square, perceives (any foe), deaf, sounds: [{ square, ft, muffled, quiet, old (nothing from there since its last turn) }] (`noises` with their places), friends: [{ label, square, ft, seen
    (it has noticed a foe, and had a turn since), out (down or gone), shares }], shares (it minds its friends at all), post (what the encounter's notes say its side was doing before the fight, already through the name gate) }. */
export function hearsView({ square, perceives = false, deaf = false, sounds = [], friends = [], shares = true, post = "" } = {}) {
  if (perceives || deaf) return null;
  const reaches = (x, far) => x.ft <= Math.min(far, x.muffled ? x.quiet ? 0 : EAR.muffled : far), feet = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) * 5;
  const up = friends.filter(f => !f.out), heard = sounds.filter(x => reaches(x, x.quiet ? EAR.quiet : EAR.fight)).sort((a, b) => !!a.old - !!b.old || a.ft - b.ft);
  const called = shares ? up.filter(f => f.seen && f.shares !== false && reaches(f, EAR.shout)).sort((a, b) => a.ft - b.ft) : [];
  const was = post ? { before: post } : {}; if (!heard.length && !called.length) return { quiet: true, ...was };
  const out = {};
  if (heard.length) { const n = heard[0], there = shares ? up.filter(f => feet(n.square, f.square) <= EAR.beside).map(f => f.label) : [], nearer = shares ? up.filter(f => !there.includes(f.label) && feet(n.square, f.square) < n.ft).length : 0;
    out.fight = { way: wayTo(square, n.square), about: near(n.ft), ...(n.muffled ? { muffled: true } : {}), ...(n.old ? { nowSilent: true } : {}), ...(nearer ? { alliesNearer: nearer } : {}), ...(there.length ? { friendsInIt: there } : {}) }; }
  if (called.length) out.alarm = called.slice(0, 3).map(f => ({ by: f.label, way: wayTo(square, f.square), about: near(f.ft) }));
  return { ...out, ...was };
}
