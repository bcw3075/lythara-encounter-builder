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
/* no monster picks a hero who is down (engine.mjs: sparesDown; SIM_DOWNED takes the rule out), and a hero seen healing draws those who read their foes (intent.mjs: MENDS). Read from the fights' own records, not from what a mind says it did.
   With $SIM_NATURES (a folder of written natures) the creatures play by those; without it by the ten of this repo, few of which lead a fight here: the healer's check then only prints */
const nat = process.env.SIM_NATURES ? ["--natures-all", process.env.SIM_NATURES] : [], fight = (seed, env) => execFileSync("node", [join(here, "replay.mjs"), "--seed", String(seed), "--settings", "all", "--scenarios", boards, "--no-gather", "--packet", "--natures", ...nat, "--mistakes", "--bands"], { env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }).toString().split("\n");
const tally = env => { const n = { down: 0, healer: 0, blows: 0 }; for (let seed = 401; seed <= 460; seed++) { let mended = null; for (const l of fight(seed, env)) { let m;
  if (m = /\(M\d+\) Strikes with .* at [^(]+\((E\d)\)/.exec(l)) { if (l.includes("unconscious")) n.down++; else if (mended) { n.blows++; if (m[1] === mended) n.healer++; } } else if (!mended && (m = /\((E\d)\) uses Heal on /.exec(l))) mended = m[1]; } } return n; };
const now = tally({}), was = tally({ SIM_DOWNED: "1" }), cold = tally({ SIM_MENDS: "0" }), part = n => n.blows ? n.healer / n.blows : 0;
ok("no monster Strikes a hero who is down, 60 fights", now.down === 0, `(${now.down})`);
ok("and without the rule (SIM_DOWNED) the same count finds such blows", was.down > 0, `(${was.down})`);
if (process.env.SIM_NATURES) ok("once a hero was seen healing, at least 3 in 100 more of the blows go to that hero than with MENDS at 0", part(now) > part(cold) + .03, `(${part(now).toFixed(3)} against ${part(cold).toFixed(3)})`);
console.log(`  blows at a hero who is down: ${now.down}, without the rule ${was.down}. Of the blows after a first Heal, at the healer: ${part(now).toFixed(3)}, with MENDS 0 ${part(cold).toFixed(3)}.`);
/* the loader: a scenario whose defenders are walled off from the party is refused */
{ const tmp = mkdtempSync(join(tmpdir(), "places-")); cpSync(boards, tmp, { recursive: true }); const dir = join(tmp, "scenarios"), f = readdirSync(dir).find(n => n.endsWith(".scenario.json")), s = JSON.parse(readFileSync(join(dir, f), "utf8"));
  let said = ""; if (Array.isArray(s.open) || Array.isArray(s.rooms)) { for (const k of ["open", "tunnels", "doors"]) if (Array.isArray(s[k])) s[k] = []; writeFileSync(join(dir, f), JSON.stringify(s)); try { run(tmp, {}, ["--scenario", s.id]); } catch (e) { said = String(e.stderr ?? e.message); } ok("a place with its ways taken out is refused by the loader", /nobody can walk|no way|can't|cannot|unknown|not/i.test(said), said.slice(0, 200)); } }
console.log(`places.test: ${pass} passed, ${fail} failed.`); process.exit(fail ? 1 : 0);
