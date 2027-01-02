/* Pure rules of the table's wishes (0.87.10, hurt-words.md, announcer.md): no Foundry in here, so the unit tests read it. */
/** How hurt an enemy looks, in the table's own words (Rhea, 2027-01-01), or null when it is whole. By quarters of its Hit Points. */
export function hurtWord({ hp = null, max = null, dead = false } = {}) {
  if (dead) return { key: "dead", text: "Dead", color: "#b9b3ab", tail: "" };
  if (!(max > 0) || !Number.isFinite(hp) || hp >= max) return null;
  const share = hp / max;
  return share <= .25 ? { key: "door", text: "At Death's Door", color: "#ff7b6b", tail: "is at death's door" } : share <= .5 ? { key: "bad", text: "Not Feeling Good", color: "#f3a04f", tail: "is not feeling good" }
    : share <= .75 ? { key: "seen", text: "Seen Better Days", color: "#f0d06a", tail: "has seen better days" } : { key: "barely", text: "Barely Hurt", color: "#a9d18e", tail: "is barely hurt" };
}
/** A dead token's place under the living ones: one below the lowest living figure, or null when it lies there already. sorts: the living tokens' own. */
export const underAll = (own, sorts) => { const low = Math.min(...sorts.map(Number).filter(Number.isFinite)); return Number.isFinite(low) && !(own < low) ? low - 1 : null; };

/* ---------- the announcer ---------- */
/* [A] who acts, [T] whom it lands on, [W] what it is done with, in small letters. Nobody gets a pronoun: the line can't know it. */
const SAY = {
  fall: ["[A] ends it! [T] [goes|go] down!", "[W] from [A], and [T] [is|are] out of this fight!", "That's all for [T]! [A] saw to it.", "[A] lands the last word, and [T] [crumples|crumple]!", "Down [goes|go] [T]! [A] isn't even slowing."],
  crit: ["What a blow! [A]'s [W] catches [T] right where it hurts!", "[A] finds the gap, and [T] reels from it!", "Ohh, [T] will feel that tomorrow! [A]'s [W] lands perfectly!", "[A] makes it look easy: [T] takes the full weight of that [W]!", "A beauty from [A]! [T] staggers!"],
  hit: ["[A]'s [W] gets through, and [T] pays for it.", "[A] lands a solid one on [T]!", "[T] can't get clear of [A]'s [W] in time!", "[A] keeps the pressure on, and [T] takes the hit.", "Contact! [A]'s [W] bites into [T]'s defenses.", "[A] picks the moment, and [T] feels it."],
  shot: ["[A] lets fly, and [T] is right in the way!", "[A] takes aim... and [T] takes the hit!", "From across the field, [A] tags [T]!", "[A]'s [W] finds [T] all the way over there!", "No distance is safe: [A] picks out [T]!"],
  miss: ["[A] swings at [T], and finds nothing but air!", "[T] slips away from [A]'s [W]. So close!", "[A]'s [W] comes in hard, and [T] isn't there anymore.", "Not this time! [T] holds off [A].", "[A] goes for [T] and comes up empty!"],
  far: ["[A]'s shot goes wide of [T]!", "[A] takes aim at [T]... and hits the scenery.", "[T] hears that one whistle past!", "Close, but [T] is still standing untouched by [A]'s [W].", "[A] lets fly, and [T] ducks just in time!"],
  burn: ["[A]'s [W] washes over [T]!", "[A] calls up [W], and [T] [is|are] right in its way!", "Magic crackles! [T] [is|are] caught in [A]'s [W]!", "[W], says [A], and [T] [wishes|wish] otherwise!", "[A] lets [W] loose, and [T] [feels|feel] the sting of it!"],
  fizz: ["[A]'s [W] flares up, and [T] [shrugs|shrug] it off!", "[A] throws [W] at [T], and [T] [rides|ride] it out!", "Plenty of light from [A]'s [W], but [T] [comes|come] through untouched!"],
  cast: ["[A] works some magic: [W]!", "The air hums as [A] calls on [W].", "[A] has [W] up and running now.", "A few words, a gesture, and there it is: [A]'s [W]!"],
  heal: ["[A] brings [T] back from the brink a little!", "Relief for [T], thanks to [A]!", "[A]'s [W] knits [T] back together!", "Good work, [A]! [T] [looks|look] a good deal better."],
  mend: ["[A] takes a breath and patches up!", "[A] looks a good deal better than a moment ago!"],
  skill: ["[A] tries [W] on [T], and it works!", "[W]! [A] gets the better of [T]!", "[A] pulls off [W] against [T]!"],
  flop: ["[A] tries [W] on [T]. It does not go as planned.", "[T] is having none of [A]'s [W]!", "[A] gives [W] a try, and [T] isn't impressed."],
  move: ["[A] is on the move, looking for a better spot.", "[A] changes the picture with a few quick steps.", "[A] shifts ground. Something's coming.", "[A] repositions, eyes on the fight."],
  wait: ["[A] holds steady and waits for the moment.", "[A] sizes things up.", "[A] keeps still. For now.", "[A] bides the time."],
  drop: ["[A] goes down!", "[A] falls! Somebody help!", "[A] can't stay standing any longer!"],
  dark: ["Something unseen strikes at [T]... and it finds its mark!", "Out of nowhere, [T] is hit! Who did that?", "An attack from nowhere, and [T] takes it!"],
  stop: ["[A]'s [W] lands on [T], and does no harm at all!", "[A] connects... and [T] stands there without a scratch!", "That should have hurt! [T] comes through [A]'s [W] unharmed."],
  darkstop: ["Something unseen strikes at [T], and does no harm!", "A blow out of nowhere lands on [T]... and leaves no mark!"],
  darkmiss: ["Something unseen goes for [T], and just misses!", "[T] flinches from a blow nobody saw coming. Missed!"],
  blind: ["[A] strikes out at something the eye can't quite catch!", "[A] lashes out into the unknown!"]
};
export const SAID = Object.keys(SAY);
/** A kind's next wording: each in turn, from a place the fight picks, so none comes twice before all have been. */
export function wording(kind, used, seed = 0) { const all = SAY[kind], n = used[kind] ?? seed % all.length; used[kind] = (n + 1) % all.length; return all[n]; }
const many = list => list.length === 1 ? list[0] : list.length === 2 ? `${list[0]} and ${list[1]}` : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
/** A weapon or a power in running text: no runes, no brackets, small letters. */
export const plainItem = s => String(s ?? "").replace(/<[^>]*>/g, "\n").split("\n").map(x => x.trim()).find(Boolean)?.split(":").at(-1).replace(/\s*\(.*\)$/, "").replace(/^\s*\+\d\s+/, "").replace(/^(?:(?:greater|major|mythic)\s+)?(?:striking|resilient)\s+/i, "").trim().toLowerCase() ?? "";
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
/** The line for a finished turn, or null when there is nothing the table may hear. who: { id, name, seen }; facts in the order they happened, each with its `to`: { id, name, seen, foe }:
    { k: "attack", w, far, out (0 to 3), to }, { k: "hurt", to, down, word, heal }, { k: "cast", w }, { k: "save", out, to }, { k: "none", to } (a blow that landed and did nothing), { k: "skill", w, out, to }, { k: "move" }. Whoever the heroes can't see has
    no name here: an unseen creature's turn is told only by the blow somebody seen took, and an unseen target is never named. */
export function announce({ who, facts = [], used = {}, seed = 0 }) {
  const at = facts.filter(f => f.to?.id !== who.id), hurts = at.filter(f => f.k === "hurt"), hits = at.filter(f => f.k === "attack"), cast = facts.filter(f => f.k === "cast").at(-1);
  const say = (kind, t, w, tail = "") => cap(wording(kind, used, seed).replace(/^\[W\]/, cap(w ?? "a blow")).replaceAll("[A]", who.name).replaceAll("[T]", t ?? "").replaceAll("[W]", w ?? "attack").replace(/\[(\w+)\|(\w+)\]/g, / and |whole lot/.test(t ?? "") ? "$2" : "$1").replace(/([^.][.!?] +)([a-z])/g, (_, a, b) => a + b.toUpperCase())) + (tail ? ` ${cap(tail)}` : "");
  const tailOf = (list, id = null) => { const t = [...list].reverse().find(f => f.to.seen && f.to.foe && (!id || f.to.id === id) && f.word?.tail && f.word.key !== "barely"); return t ? `${t.to.name} ${t.word.tail}.` : ""; };
  const names = list => { const seen = [...new Map(list.filter(f => f.to?.seen).map(f => [f.to.id, f.to.name])).values()]; return !seen.length ? null : seen.length > 3 ? "the whole lot of them" : many(seen); };
  const harm = hurts.filter(f => !f.heal), seenHarm = harm.filter(f => f.to.seen);
  const spared = new Set(at.filter(f => f.k === "none" && !harm.some(h => h.to.id === f.to.id)).map(f => f.to.id));
  if (!who.seen) {   /* only what a hero or a friend in plain view suffered */
    const hit = hits.filter(f => f.to?.seen && !f.to.foe), got = hit.find(f => f.out >= 2); if (!hit.length) return null;
    const down = seenHarm.find(f => f.down && !f.to.foe); return say(got ? spared.has(got.to.id) ? "darkstop" : "dark" : "darkmiss", (got ?? hit[0]).to.name) + (down ? ` ${cap(down.to.name)} goes down!` : "");
  }
  const weapon = f => f ? hits.filter(h => h.to?.id === f.to.id && h.out >= 2).at(-1)?.w ?? cast?.w ?? hits.at(-1)?.w ?? null : null;
  const downs = seenHarm.filter(f => f.down); if (downs.length) return say("fall", names(downs), weapon(downs.at(-1)), downs.length === 1 ? tailOf(seenHarm.filter(f => !f.down && f.to.id !== downs[0].to.id)) : "");
  const self = facts.find(f => f.k === "hurt" && f.to?.id === who.id && f.down); if (self) return say("drop");
  const best = hits.filter(f => f.to?.seen && f.out >= 2).sort((a, b) => spared.has(a.to.id) - spared.has(b.to.id) || b.out - a.out)[0]; if (best && spared.has(best.to.id) && !(cast && seenHarm.length)) return say("stop", best.to.name, best.w); if (best && !spared.has(best.to.id)) return say(best.out === 3 ? "crit" : best.far ? "shot" : "hit", best.to.name, best.w, tailOf(seenHarm, best.to.id));
  if (cast && seenHarm.length) return say("burn", names(seenHarm), cast.w, tailOf(seenHarm));
  const healed = hurts.filter(f => f.heal && f.to.seen); if (healed.length) return say("heal", names(healed), cast?.w ?? "care");
  const missed = hits.filter(f => f.to?.seen).at(-1); if (missed) return say(missed.far ? "far" : "miss", missed.to.name, missed.w);
  const saved = at.filter(f => f.k === "save" && f.to.seen); if (cast && saved.length && saved.every(f => f.out >= 2)) return say("fizz", names(saved), cast.w);
  if (hits.length) return say("blind");
  const skill = at.filter(f => f.k === "skill" && f.to?.seen).at(-1); if (skill) return say(skill.out >= 2 ? "skill" : "flop", skill.to.name, skill.w);
  if (cast) return say("cast", null, cast.w);
  if (facts.some(f => f.k === "hurt" && f.heal && f.to?.id === who.id)) return say("mend");
  return say(facts.some(f => f.k === "move") ? "move" : "wait");
}
