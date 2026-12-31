/* A creature whose own nature guards a place has that place also where a scenario says nothing (scenario.mjs: posts; packet.mjs: begin). Run: node tools/sim/guards.test.mjs. It sets SIM_LAYERS. The scenario's word still wins: "post": false is no post, a number is so many feet.
   NOT TESTED HERE: whether the place is the right one (it is where the creature stands at the start). */
process.env.SIM_LAYERS = "1";
const { readFileSync } = await import("node:fs"); let good = 0, bad = 0; const is = (name, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a === b) good++; else { bad++; console.log(`FAIL ${name}\n     got  ${a}\n     want ${b}`); } };
const src = readFileSync(new URL("./scenario.mjs", import.meta.url), "utf8"), m = /posts\.push\((typeof .*?)\); groupOf/.exec(src), read = new Function("g", `return ${m[1]};`);
is("what a scenario says of a post", [{}, { post: false }, { post: true }, { post: 10 }].map(read), [null, false, true, 10]);
const pk = readFileSync(new URL("./packet.mjs", import.meta.url), "utf8"), w = /if \(atPost \? (.*?) \/\*/.exec(pk), has = new Function("atPost", "i", "c", "process", `return !!(${w[1]});`), layers = { env: { SIM_LAYERS: "1" } }, none = { env: {} };
const guard = { mind: "cunning", nature: { post: { is: true } } }, roams = { mind: "cunning", nature: { post: { is: false } } }, stone = { mind: "mindless", nature: { post: { is: true } } };
is("who gets one: a guard by nature unless told otherwise, nobody else", [[null, guard], [false, guard], [true, roams], [null, roams], [null, stone]].map(([p, c]) => has([p], 0, c, layers)), [true, false, true, false, true]);
is("without the layers only the mindless one, as before", [guard, stone].map(c => has([null], 0, c, none)), [false, true]);
console.log(`guards.test: ${good} passed, ${bad} failed.`); process.exit(bad ? 1 : 0);
