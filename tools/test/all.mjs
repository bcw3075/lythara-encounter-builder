/* Every test file at the same time, each in its own process (0.87.5): they share nothing. Says each one's time and last line; shows all of one that fails, and fails if any does. */
import { spawn } from "node:child_process";
const files = ["tools/test/unit.mjs", "tools/test/places.mjs", "tools/test/loop.mjs", "tools/test/score.mjs", "tools/test/owed.mjs", "tools/tester/test.mjs", "tools/test/lint.mjs"];
const run = f => new Promise(done => { const t = Date.now(), p = spawn(process.execPath, [f]); let out = ""; for (const s of [p.stdout, p.stderr]) s.on("data", d => out += d); p.on("close", code => done({ f, code, out, s: Math.round((Date.now() - t) / 1000) })); });
const all = await Promise.all(files.map(run)); let bad = 0;
for (const { f, code, out, s } of all) { if (code !== 0) { bad++; console.log(out); } console.log(`${code === 0 ? "ok" : "FAILED"} ${f} (${s} s): ${out.trim().split("\n").at(-1)}`); }
process.exit(bad ? 1 : 0);
