/* Starts the tester on a page (PF2 Test only). It is the command of the world's macro "bench:boot", run with REF, a commit of this repo: the page reads the files from GitHub at that commit,
   so what runs is what is committed. The modules import each other by name; a page can't import from raw.githubusercontent.com (its type is plain
   text), so each file becomes a blob and the names are pointed at the blobs. */
const FILES = ["rolled.mjs", "rules.mjs", "referee.mjs", "page.mjs", "cases.mjs", "table.mjs", "fights.mjs", "lasting.mjs", "scripts.mjs", "judge.mjs", "powers.mjs", "lives.mjs", "rounds.mjs", "follow.mjs", "thinker.mjs", "ledger.mjs", "plants.mjs", "report.mjs", "told.mjs", "bouts.mjs", "grid.mjs", "host.mjs"];
if (game.world.id !== "pf2-test" || !["PF2 Test", "PF2 Test (private copy)"].includes(game.world.title)) throw new Error("The tester runs in PF2 Test only.");
window.__bench?.quit?.();
const url = {};
for (const f of FILES) {
  const r = await fetch(`https://raw.githubusercontent.com/bcw3075/lythara-encounter-builder/${REF}/tools/tester/${f}`); if (!r.ok) throw new Error(`${f}: ${r.status}`);
  const src = (await r.text()).replace(/from "\.\/([a-z]+\.mjs)"/g, (m, n) => { if (!url[n]) throw new Error(`${f} needs ${n} first`); return `from "${url[n]}"`; });
  url[f] = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
}
const { start } = await import(url["page.mjs"]), host = game.user.name === "Angel" ? await import(url["host.mjs"]) : null;
window.__bench = start({ ref: REF }); if (host) host.attach(window.__bench);
return { user: game.user.name, ref: REF, host: !!host };
