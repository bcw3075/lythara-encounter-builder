/* Fetches PF2e's own public creature data (Monster Core and NPC Core) into tools/sim/data/pf2e, which git ignores. It is never committed.
   Usage: node tools/sim/fetch.mjs            downloads it from the system's public repository
          node tools/sim/fetch.mjs --from DIR copies it from a folder that already holds packs/pathfinder-monster-core and packs/pathfinder-npc-core
   The download is unpacked into a new folder first and swapped in only when it is whole, so a failed download never harms what is there. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "data", "pf2e"), TMP = path.join(HERE, "data", "pf2e-new");
const URL_ = "https://codeload.github.com/foundryvtt/pf2e/tar.gz/refs/heads/master", PACKS = ["pathfinder-monster-core", "pathfinder-npc-core"];
const count = d => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).filter(f => String(f).endsWith(".json") && !path.basename(String(f)).startsWith("_")).length : 0;

fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const from = process.argv.includes("--from") ? process.argv[process.argv.indexOf("--from") + 1] : null;
let commit = "not known (the archive doesn't say)";
if (from) for (const p of PACKS) fs.cpSync(path.join(from, "packs", p), path.join(TMP, "packs", p), { recursive: true });
else {
  /* bash with pipefail: a cut-off download fails the whole line, not just curl's half of it */
  const tar = path.join(TMP, "pf2e.tar.gz");
  const r = spawnSync("bash", ["-c", 'set -o pipefail; curl -fsSL --retry 2 "$1" | tee "$2" | tar xz -C "$3" --strip-components=1 --wildcards "*/packs/pathfinder-monster-core/*" "*/packs/pathfinder-npc-core/*"', "fetch", URL_, tar, TMP], { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) { fs.rmSync(TMP, { recursive: true, force: true }); console.error(`The download failed (exit ${r.status}). What was there before is untouched. With a copy at hand: node tools/sim/fetch.mjs --from DIR`); process.exit(1); }
  /* GitHub writes the commit into the archive's own header, where git can read it back */
  const id = spawnSync("bash", ["-c", 'gzip -dc "$1" 2>/dev/null | git get-tar-commit-id', "id", tar], { encoding: "utf8" }).stdout?.trim(); if (/^[0-9a-f]{40}$/.test(id ?? "")) commit = id;
  fs.rmSync(tar, { force: true });
}
const n = PACKS.map(p => count(path.join(TMP, "packs", p)));
if (n.some(x => x < 50)) { console.error(`That doesn't look whole: ${PACKS.map((p, i) => `${p} ${n[i]} files`).join(", ")}. Nothing was changed.`); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(1); }
fs.writeFileSync(path.join(TMP, "SOURCE.txt"), `PF2e system data, packs ${PACKS.join(" and ")}\nFrom: ${from ? "a local copy" : URL_}\nCommit: ${commit}\nFetched: ${new Date().toISOString()}\nFiles: ${PACKS.map((p, i) => `${p} ${n[i]}`).join(", ")}\n`);
fs.rmSync(OUT, { recursive: true, force: true }); fs.renameSync(TMP, OUT);
console.log(fs.readFileSync(path.join(OUT, "SOURCE.txt"), "utf8").trim());
