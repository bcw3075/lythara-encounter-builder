/* Real places (R1 to R8): checks that need the prepared scenarios, which are private and live outside this repo.
   Run: node tools/sim/places.test.mjs [folder]   (default: ../../../angel-mod-private/test-data/sim-boards, or $SIM_BOARDS). Without the folder it says so and passes nothing.
   What it holds: 200 fights in the scenarios play to an end with no referee stop; the whole-turn review (R7) cuts the actions creatures with a mind leave unused, measured against the same fights without it (SIM_NO_REVIEW); the loader refuses a place nobody can walk through. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), boards = resolve(process.argv[2] ?? process.env.SIM_BOARDS ?? join(here, "../../../angel-mod-private/test-data/sim-boards"));
if (!existsSync(join(boards, "scenarios"))) { console.log(`places.test: no scenarios at ${boards}: nothing run.`); process.exit(0); }
let pass = 0, fail = 0; const ok = (name, yes, seen = "") => { if (yes) pass++; else { fail++; console.log(`FAILED: ${name} ${seen}`); } };
const run = (folder, env = {}, more = []) => JSON.parse(execFileSync("node", [join(here, "run.mjs"), "--fights", "200", "--seed", "7", "--procs", "4", "--no-check", "--settings", "all", "--scenarios", folder, "--no-gather", "--packet", "--natures", "--mistakes", "--bands", ...more], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }).toString());
const idle = d => { const m = d.movesShown?.cunning; return m && m.turns ? m["actions unused"] / m.turns : null; };
const on = run(boards), off = run(boards, { SIM_NO_REVIEW: "1" });
ok("no referee stop in 200 scenario fights", Object.keys(on.refereeBreaks ?? {}).length === 0, JSON.stringify(on.refereeBreaks));
ok("every scenario fight has a winner", Object.keys(on.noWinner ?? {}).length === 0, JSON.stringify(on.noWinner));
const a = idle(on), b = idle(off);
ok("creatures with a mind took turns", a !== null && b !== null);
ok("with the whole turn weighed they leave at least 0.05 fewer actions a turn unused than without it (SIM_NO_REVIEW)", a < b - .05, `(${a?.toFixed(3)} against ${b?.toFixed(3)})`);
ok("and the check is seen to fail when both runs are without it", !(b < b - .05));
console.log(`  unused actions a turn, creatures with a mind: ${a?.toFixed(3)} with the review, ${b?.toFixed(3)} without.`);
/* the loader: a scenario whose defenders are walled off from the party is refused */
{ const tmp = mkdtempSync(join(tmpdir(), "places-")); cpSync(boards, tmp, { recursive: true }); const dir = join(tmp, "scenarios"), f = readdirSync(dir).find(n => n.endsWith(".scenario.json")), s = JSON.parse(readFileSync(join(dir, f), "utf8"));
  let said = ""; if (Array.isArray(s.open) || Array.isArray(s.rooms)) { for (const k of ["open", "tunnels", "doors"]) if (Array.isArray(s[k])) s[k] = []; writeFileSync(join(dir, f), JSON.stringify(s)); try { run(tmp, {}, ["--scenario", s.id]); } catch (e) { said = String(e.stderr ?? e.message); } ok("a place with its ways taken out is refused by the loader", /nobody can walk|no way|can't|cannot|unknown|not/i.test(said), said.slice(0, 200)); } }
console.log(`places.test: ${pass} passed, ${fail} failed.`); process.exit(fail ? 1 : 0);
