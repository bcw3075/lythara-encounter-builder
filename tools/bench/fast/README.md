# The speed trial: Opus 5.5 in fast mode against today's Opus 5.6

40 saved monster turns, each planned once by today's model and once by Opus 5.5 with `speed: "fast"` (twice the price). Needs bridge 0.23.0. `arms.mjs` the two arms, `trial.mjs` the run, `boot.js` starts it on the bridge's page, `judge.mjs` blind sheets and the speeds. Test: `node tools/bench/fast/fast.test.mjs`.

The money rules are the proof's (branch `claude/project-thread-83nst8`, `tools/sim/proof/README.md`): one call first and nothing more until it is a whole plan; nothing asked twice; the first bad answer ends the run for good, and so does a fast call that didn't run fast; never past LIMIT, counting what is still out at its most (about $0.70 a fast call, so 4.50 stops near $3.80). Two calls at once. The bridge itself asks again, uncharged, when the API is busy; `tries` in an answer says how often.

```js
const REF = "<commit>", RUN = "fast1", CEILING = <api.bench.spent + 8>, LIMIT = 4.5, N = 40;
const boot = await (await fetch(`https://raw.githubusercontent.com/bcw3075/lythara-encounter-builder/${REF}/tools/bench/fast/boot.js`)).text();
return await (Object.getPrototypeOf(async function () {}).constructor("REF", "RUN", "CEILING", "LIMIT", "N", boot))(REF, RUN, CEILING, LIMIT, N);
```

It sends nothing. Then `await __fast.one()`, `__fast.first()` until it isn't null (read it: `speed: "fast"`, a whole plan, its cost), `await __fast.rest()`, `__fast.status()` until `done` or `stopped`, `__fast.pack()` and `pack(1)` on, `__fast.packets()` for the sheets. Afterwards `__angelBench.ceiling = 0`.

A real fight in fast mode: `globalThis.__angelFast = true` on the same page (test worlds only), `delete globalThis.__angelFast` after.
