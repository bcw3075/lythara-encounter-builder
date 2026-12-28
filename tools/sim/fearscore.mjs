/* HOW OFTEN FEAR SHOWS, AS WHAT, AND FROM WHAT (--natures, step N8g). Counted out of the events alone (events.mjs) and the line-up; no mind may read it.
     acts     by what it did (FEAR_WORDS), of all of them          causes   what it had seen or felt, each time that was part of it          minds, natured   the same by Mind, and for each creature with a written nature
     turns    all turns of those who are awake and up, to set them against */
import { E, FEAR_WORDS, FRIGHT_WORDS } from "./events.mjs";

const nums = (a, b) => { for (const [k, v] of Object.entries(b)) if (typeof v === "number") a[k] = (a[k] ?? 0) + v; else nums(a[k] ??= {}, v); return a; };
/** Keeps the count of fight after fight. log: for playFight (then: another log to pass everything on to). */
export function makeFears(then = null) {
  const out = { acts: {}, causes: {}, minds: {}, natured: {}, fights: 0, scared: 0 }; let set = null, any = false; const row = c => [out.minds[c.mind] ??= { turns: 0 }, ...(c.nature ? [out.natured[c.name] ??= { turns: 0 }] : [])];
  return { out, log: { begin(s) { set = s; any = false; then?.begin(s); }, note(e, a, b, c) { then?.note(e, a, b, c); if (e === E.TURN) { if (!set.cards[a].role) for (const r of row(set.cards[a])) r.turns++; return; } if (e !== E.FEAR) return; const w = FEAR_WORDS[b]; if (b < 7) any = true;
      out.acts[w] = (out.acts[w] ?? 0) + 1; FRIGHT_WORDS.forEach((f, k) => { if (c >> k & 1) out.causes[f] = (out.causes[f] ?? 0) + 1; }); for (const r of row(set.cards[a])) r[w] = (r[w] ?? 0) + 1; }, over(how) { then?.over(how); out.fights++; if (any) out.scared++; } } };
}
export const addFears = (a, b) => nums(a, b);
/** For the summary of run.mjs. */
export const fearWords = s => { const line = r => FEAR_WORDS.filter(w => r[w]).map(w => `${w} ${r[w]}`).join(", ") || "never", all = by => Object.fromEntries(Object.entries(by).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, r]) => [k, `${r.turns} turns: ${line(r)}`])); return { "fights in which somebody was afraid": `${s.scared} of ${s.fights}`, all: line(s.acts), "what frightened them": Object.fromEntries(FRIGHT_WORDS.filter(w => s.causes[w]).map(w => [w, s.causes[w]])), byMind: all(s.minds), byNature: all(s.natured) }; };
