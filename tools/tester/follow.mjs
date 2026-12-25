/* A turn on Auto, told apart into its steps, so the referee can judge each as if it had been pressed. The module writes `pos` on the request as a step ends and then
   pauses (its setting autoPause) before the next. A step is over at that write; what it did is read once the table has been still for a moment, inside that pause.
   A step whose results were still landing when the next one began can't be told apart: it and the rest of that turn are kept as `unclear`, counted and never judged.
   Pure: the page gives it its eyes, so it is node-tested. */
import { runsOn } from "./rules.mjs";

const copy = x => JSON.parse(JSON.stringify(x ?? null)), any = o => Object.keys(o ?? {}).length > 0;
/** id: the request; read(): { q: that request as it stands (null: gone), last: the creature's newest one, mine: is it still its turn }; tape(): the events so far;
    calm: how long nothing may have happened before a step's results are read; pause: the module's own, in ms; busy(from): is something asked since then still being answered (a save's card). */
export function follower({ id, read, snap, tape, clock = Date.now, calm = 900, pause = 3000, busy = () => false }) {
  const F = { steps: [], unclear: [], dropped: [], over: false, end: null, mark: null }, logs = {}; let steps = [], cur = null, wait = null, held = snap(), seen = tape().length, noted, prev = null, quick = false;
  const still = () => clock() - Math.max(wait.t, tape().at(-1)?.t ?? 0) >= calm && !busy(cur.from), begin = (i, before, t) => { cur = { i, before, from: tape().length, t, at: prev == null || quick ? t : Math.max(t, prev + pause) }; };
  function finish(q, last) { const pos = q?.pos ?? cur.i; wait = { t: clock(), pos, q: { state: q?.state ?? "gone", note: q?.note ?? null, why: !!q?.why?.length }, renewed: !!last && last.id !== id, last: last && { state: last.state, pos: last.pos ?? null, note: last.note ?? null } }; }
  /* sure: its results are all there. The next step begins where this one was read, so nothing between the two is lost: it counts for the next */
  function close(after, sure, on, why = "never still") {
    const { i, before, from, at, t } = cur, w = wait, n = w.renewed ? w.last : { ...w.q, pos: w.pos }, events = copy(tape().slice(from)), S = { i, req: id, step: copy(steps[i]), want: null, before, from, faces: {}, over: true, after, events, state: n.state === "running" ? "ready" : n.state, pos: n.pos,
      said: !w.q.note ? null : noted && w.q.note.startsWith(noted) ? w.q.note.slice(noted.length).trim() || null : w.q.note, note: n.note, newRequest: w.renewed, claim: copy(logs[i]), dice: null, asked: [], ms: Math.max(0, w.t - at), span: [t, clock()], auto: true, ...(w.renewed && w.pos <= i ? { again: true } : {}) };
    noted = w.q.note; prev = w.t; cur = wait = null;
    /* it looked again and asked for a new plan, or had nothing left to do it with: the step was never begun */
    if (w.pos <= i && !any(S.claim) && (w.renewed || w.q.why)) F.dropped.push(S); else if (!sure || F.unclear.length || !S.step) F.unclear.push({ ...S, unsure: why }); else F.steps.push(S);
    if (on && w.pos < steps.length) begin(w.pos, after, clock());
  }
  /** At every write to the fight. */
  F.saw = () => { if (F.over) return; const { q, last, mine } = read();
    if (!mine) { if (tape().length !== seen) { seen = tape().length; held = snap(); } const inside = !!cur && !wait; if (inside) finish(q, last);
      /* a Delay passes the turn itself, before its step is written off */
      if (cur) close(held, inside ? steps[cur.i]?.do === "delay" : still(), false, inside ? "the turn passed inside it" : undefined); F.end = held; F.mark = tape().length; F.over = true; return; }   /* the next creature's turn has begun: what is seen from now on is its doing */
    if (!q) return; if (q.steps?.length) steps = q.steps; const pos = q.pos ?? 0;
    for (const k of new Set([cur?.i, pos])) if (k != null && any(q.log?.[k])) logs[k] = copy(q.log[k]);   /* the module thins an old request's record as it asks anew */
    if (!cur && ["running", "saves"].includes(q.state) && pos < steps.length) { noted ??= q.note ?? null; begin(pos, snap(), clock()); }
    if (!cur) return;
    if (wait) { if (wait.pos > cur.i && any(q.log?.[wait.pos])) { close(held, false, true); return F.saw(); } if (q.state !== wait.q.state || pos !== wait.pos) finish(q, last); else { wait.renewed = !!last && last.id !== id; if (wait.renewed) wait.last = { state: last.state, pos: last.pos ?? null, note: last.note ?? null }; } return; }
    if (pos > cur.i) { finish(q, last); if (pos > cur.i + 1) { F.unclear.push({ i: cur.i, jumped: pos }); } if (q.state === "running" && runsOn(steps, pos)) { quick = true; close(snap(), true, true); quick = false; } }
    else if (!["running", "saves", "ready", "submitted"].includes(q.state)) finish(q, last); };
  /** Ten times a second. */
  F.tick = () => { F.saw(); if (F.over) return; if (tape().length !== seen) { seen = tape().length; held = snap(); } /* its pause is over and it wasn't still: what comes now may be the next step's */
    if (wait && !still() && wait.pos < steps.length && clock() - wait.t > pause - 100 && read().q?.state === "running") return close(held, false, true);
    if (wait && still()) { held = snap(); const on = read().q?.state === "running"; close(held, true, on); } };
  /** A step is over and its results are still being waited for. */
  F.busy = () => !F.over && !!wait;
  /** The turn is no longer watched. */
  F.stop = () => { if (cur && wait) close(held, still(), false); else if (cur) F.unclear.push({ i: cur.i, never: true }); cur = null; F.end ??= held; F.over = true; return F; };
  /** What a player was asked, and whose saves were rolled for them, each given to its step. */
  F.give = (asked, saves) => { for (const S of [...F.steps, ...F.unclear]) { if (!S.span) continue; S.asked = asked.filter(a => a.t >= S.span[0] && a.t < S.span[1]); const s = saves?.[`${id}.${S.i}`]; if (s?.saves) S.saves = s.saves; if (s?.saveFace) S.saveFace = s.saveFace; } return F; };
  return F;
}
