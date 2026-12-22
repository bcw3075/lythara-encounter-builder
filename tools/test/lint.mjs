/* The lint step (0.57.0, EB-32): eslint over scripts/ with the small config in tools/lint/ (undefined names, dead names, duplicate keys and
   imports). The module has no build step, so a typo in a branch the unit tests never run is otherwise found only live. Part of `tests`, so the
   gate runs it. Needs eslint 9 on the PATH (the cloud workspace has it); without it the run fails and says so. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const r = spawnSync("eslint", ["--no-config-lookup", "-c", "tools/lint/eslint.config.mjs", "--max-warnings", "0", "scripts"], { cwd: root, stdio: "inherit" });
if (r.error) { console.error(`lint: eslint could not run (${r.error.code ?? r.error.message}). Install it (npm i -g eslint@9) and run again.`); process.exit(1); }
if (r.status !== 0) { console.error("lint: failed"); process.exit(r.status ?? 1); }
/* a troop's combatant has no tokenId in PF2e (four tokens share it): only tidOf knows its token (0.67.2, EB-134) */
const bare = fs.readdirSync(path.join(root, "scripts"), { recursive: true }).map(String).filter(f => f.endsWith(".mjs") && f !== "builder.mjs")
  .flatMap(f => fs.readFileSync(path.join(root, "scripts", f), "utf8").split("\n").flatMap((l, i) => /\bcombatant\)?\??\.tokenId\b/.test(l) ? [`scripts/${f}:${i + 1}`] : []));
if (bare.length) { console.error(`lint: combatant.tokenId is empty for a troop, use tidOf: ${bare.join(", ")}`); process.exit(1); }
console.log("lint: clean");
