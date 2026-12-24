/* The journal a build files, as plain page data. Pure: no Foundry globals. Brief text is escaped; @Check links still work because
   they use no markup. GM truth goes in a secret section. Only what the brief says is written: no story is made up.
   There is no Tactics page since 0.24.0: how a monster behaves is its mind (minds.mjs), read and edited in the Monster Minds window. */
export const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const paras = s => esc(s).split(/\n{2,}|\r?\n/).filter(Boolean).map(p => `<p>${p}</p>`).join("");
const block = (head, s) => s ? `<h3>${esc(head)}</h3>${paras(s)}` : "";

export function journalPages(brief, { threat, setup = [], treasure = [], treasureNote = "" } = {}) {
  const t = threat ?? {}, story = [block("Why here", brief.why), block("What they want", brief.want), block("What they were doing", brief.doing), block("How they retreat", brief.retreat)].join("");
  const overview = `${brief.beat ? `<p><em>${esc(brief.beat)}</em></p>` : ""}<h3>Threat</h3><p>${esc(t.rating ?? "unknown")}: ${esc(t.xp ?? "?")} XP for ${esc(t.size ?? "?")} PCs of level ${esc(t.level ?? "?")}.</p>${t.claimNote ? `<p><strong>${esc(t.claimNote)}</strong></p>` : ""}<h3>On the map</h3><ul>${setup.map(s => `<li>${esc(s)}</li>`).join("")}</ul>${story}`;
  const j = brief.journal, learn = [j.truth ? `<section class="secret"><h3>GM truth</h3>${paras(j.truth)}</section>` : "", block("What locals believe", j.locals), block("What the party can learn", j.learn)].join("");
  const loot = `${treasure.length ? `<ul>${treasure.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : "<p>None placed.</p>"}${treasureNote ? `<p>${esc(treasureNote)}</p>` : ""}`;
  return [
    { name: "Overview", content: overview },
    ...(learn ? [{ name: "What can be learned", content: learn }] : []),
    { name: "Treasure", content: loot }
  ];
}

/** A note's text as HTML: one paragraph per line or blank-line block, each escaped (0.61.0, EB-52: a note of several paragraphs was one). */
export const paragraphs = text => String(text ?? "").split(/\n+/).map(x => x.trim()).filter(Boolean).map(x => `<p>${esc(x)}</p>`).join("") || "<p></p>";

/* a list line's text as it reads, however the editor wrote it back */
const asRead = h => h.replace(/&(quot|#39|apos|lt|gt|nbsp|amp);/g, (_, e) => ({ quot: '"', "#39": "'", apos: "'", lt: "<", gt: ">", nbsp: " ", amp: "&" })[e]).replace(/\s+/g, " ").trim();
/** The Overview after the build was moved: each creature's line under "On the map" says where it is now. Only a line that still reads exactly as the build last
    wrote it changes, so no word of the GM's is lost. lines: [{ key, was, now }]. Gives the page and the keys whose line was found. */
export function movedLines(html, lines) {
  const left = [...lines], done = [];
  const out = String(html ?? "").replace(/(<li[^>]*>\s*(?:<p[^>]*>)?)([^<]+)(?=(?:<\/p>)?\s*<\/li>)/g, (all, open, text) => {
    const k = left.findIndex(l => asRead(esc(l.was)) === asRead(text)); if (k < 0) return all; const [l] = left.splice(k, 1); done.push(l.key); return `${open}${esc(l.now)}`; });
  return { html: out, done };
}
