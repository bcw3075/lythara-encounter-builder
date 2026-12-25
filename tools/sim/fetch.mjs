/* Fetches PF2e's own public data into tools/sim/data/pf2e, which git ignores: the creatures (Monster Core and NPC Core), and for the heroes the classes, class features, feats, spells, equipment
   and ancestries. It is never committed.
   Usage: node tools/sim/fetch.mjs            downloads the release named below from the system's public repository
          node tools/sim/fetch.mjs --from DIR copies it from a folder that already holds that repository's packs/pf2e (or, before 8.0, packs)
   To move to another release: change COMMIT (`git ls-remote --tags https://github.com/foundryvtt/pf2e` lists them as pf2e-8.7.2 and so on), fetch, then run cover.mjs and test.mjs. The version is
   read out of what was fetched, not typed here.
   The download is unpacked into a new folder first and swapped in only when it is whole, so a failed download never harms what is there. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, "data", "pf2e"), TMP = path.join(HERE, "data", "pf2e-new");
/* the commit of the tag pf2e-8.7.2, the version the recorded fights were played on */
const COMMIT = "42040d8b7850e7a99389887e2e0d8ae166b08815", URL_ = `https://codeload.github.com/foundryvtt/pf2e/tar.gz/${COMMIT}`, PACKS = ["pathfinder-monster-core", "pathfinder-npc-core", "classes", "class-features", "feats", "spells", "equipment", "ancestries"];
const count = d => fs.existsSync(d) ? fs.readdirSync(d, { recursive: true }).filter(f => String(f).endsWith(".json") && !path.basename(String(f)).startsWith("_")).length : 0;

fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
const from = process.argv.includes("--from") ? process.argv[process.argv.indexOf("--from") + 1] : null;
let commit = "not known (the archive doesn't say)";
const packAt = (dir, p) => [path.join(dir, "packs", "pf2e", p), path.join(dir, "packs", p)].find(d => fs.existsSync(d)) ?? path.join(dir, "packs", "pf2e", p);   /* the packs moved down a folder in 8.0 */
const versionAt = dir => { for (const f of ["package.json", "system.pf2e.json", "system.json"]) try { const v = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")).version; if (/^\d+\.\d+\.\d+/.test(v)) return v; } catch { /* the next file may say */ } return "not known"; };
let version;
if (from) { version = versionAt(from); for (const p of PACKS) if (fs.existsSync(packAt(from, p))) fs.cpSync(packAt(from, p), path.join(TMP, "packs", p), { recursive: true }); }
else {
  /* bash with pipefail: a cut-off download fails the whole line, not just curl's half of it */
  const tar = path.join(TMP, "pf2e.tar.gz"), whole = path.join(TMP, "whole"); fs.mkdirSync(whole);
  const r = spawnSync("bash", ["-c", 'set -o pipefail; curl -fsSL --retry 2 "$1" | tee "$2" | tar xz -C "$3" --strip-components=1 --wildcards "pf2e-*/package.json" "${@:4}"', "fetch", URL_, tar, whole, ...PACKS.map(p => `*/packs/pf2e/${p}/*`)], { stdio: ["ignore", "inherit", "inherit"] });
  if (r.status !== 0) { fs.rmSync(TMP, { recursive: true, force: true }); console.error(`The download failed (exit ${r.status}). What was there before is untouched. With a copy at hand: node tools/sim/fetch.mjs --from DIR`); process.exit(1); }
  /* GitHub writes the commit into the archive's own header, where git can read it back */
  const id = spawnSync("bash", ["-c", 'gzip -dc "$1" 2>/dev/null | git get-tar-commit-id', "id", tar], { encoding: "utf8" }).stdout?.trim(); if (/^[0-9a-f]{40}$/.test(id ?? "")) commit = id;
  if (commit !== COMMIT) { console.error(`The archive says it is commit ${commit}, not ${COMMIT}. Nothing was changed.`); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(1); }
  version = versionAt(whole); fs.mkdirSync(path.join(TMP, "packs")); for (const p of PACKS) if (fs.existsSync(packAt(whole, p))) fs.renameSync(packAt(whole, p), path.join(TMP, "packs", p));
  fs.rmSync(tar, { force: true }); fs.rmSync(whole, { recursive: true, force: true });
}
const n = PACKS.map(p => count(path.join(TMP, "packs", p)));
if (n.some((x, i) => x < (PACKS[i] === "classes" ? 20 : 50))) { console.error(`That doesn't look whole: ${PACKS.map((p, i) => `${p} ${n[i]} files`).join(", ")}. Nothing was changed.`); fs.rmSync(TMP, { recursive: true, force: true }); process.exit(1); }
fs.writeFileSync(path.join(TMP, "SOURCE.txt"), `PF2e system data, packs ${PACKS.join(", ")}\nFrom: ${from ? "a local copy" : URL_}\nVersion: ${version}\nCommit: ${commit}\nFetched: ${new Date().toISOString()}\nFiles: ${PACKS.map((p, i) => `${p} ${n[i]}`).join(", ")}\n`);
fs.rmSync(OUT, { recursive: true, force: true }); fs.renameSync(TMP, OUT);
console.log(fs.readFileSync(path.join(OUT, "SOURCE.txt"), "utf8").trim());
