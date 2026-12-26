# The proof: do a nature and an intent change real monster play?

Saved monster turns, each planned once in three ways by Opus 5.6 (no effort sent, as in the module's API route): **today** (the packet as recorded), **nature** (its mind lines and Notes replaced by the creature's nature from `../natures/first-ten.json`) and **intent** (the same, with a short addition to the instructions). `arms.mjs` holds the arms, `proof.mjs` the run, `boot.js` starts it on the bridge's page, `judge.mjs` makes blind judging sheets afterwards. Test: `node tools/sim/proof/proof.test.mjs`.

## The money rules in the kit

- `one()` sends one call. `rest()` does nothing until that answer is a whole plan.
- The kit asks nothing twice. The first answer that is an error, empty, cut off, no plan or without a price ends the run for good, after a reload too.
- It sends nothing that could take the answers' cost, plus the most the calls still out could cost, past LIMIT. One call can cost $0.46 at most, so a LIMIT of 9.50 stops at about $9.04 spent.
- At most 4 calls are out. A stopped run can still get, and pay for, answers to those.
- **Not in the kit's hands:** the bridge (0.22.1, `src/bench.mjs`, `one`) tries a call again by itself, up to 4 tries in all, when the API is busy (429 or 5xx) or can't be reached within 30 seconds. "No retries of any kind" needs a change there first.

## Opening the bridge's test lane

It has been shut since 2026-12-25. From the bridge's code (0.22.1):

1. In the bridge's `config.json`: `benchUntil` a time ahead (the lane doesn't start once it is past), and `benchCeiling` at least CEILING below. Restart the bridge: it reads both only at its start.
2. `foundry_status` shows `api.bench`: `open` must be true. `spent` is the count so far, kept over restarts, real fights included (about $125.60 on 2026-12-25).
3. CEILING is counted on that same total: `spent` + 10, not 10. The bridge refuses a call that could pass it, which ends the run.
4. The world must be PF2 Test, with no API fight running meanwhile: its cost counts towards the same ceiling.

Not known: whether the Console workspace's monthly spend limit has room. The bridge can't see it.

## Running it

Push the commit first; the page loads the files from GitHub. Then `run_script` on the bridge's page (the default target), with `background: true` if reading all of `bench-out` takes over two minutes:

```js
const REF = "<commit>", RUN = "nature1", CEILING = <api.bench.spent + 10>, LIMIT = 9.5, N = 75;
const boot = await (await fetch(`https://raw.githubusercontent.com/bcw3075/lythara-encounter-builder/${REF}/tools/sim/proof/boot.js`)).text();
return await (Object.getPrototypeOf(async function () {}).constructor("REF", "RUN", "CEILING", "LIMIT", "N", boot))(REF, RUN, CEILING, LIMIT, N);
```

It sends nothing. Read what it returns: how many turns, which creatures, from which files. Then, one script each:

1. `return await __proof.one()`
2. `return __proof.first()` until it isn't null. Read it: a whole plan, `stop: "end_turn"`, its cost, and a reason that names an intent.
3. `return await __proof.rest()`
4. `return __proof.status()` until `done` or `stopped`. `return __proof.stop()` ends it by hand.
5. `return __proof.pack()` says how many parts there are; `return __proof.pack(1)` and so on hand them back. Save each as its own JSON file. The answers are also in `Data/bench-out/proof-<RUN>/`.

After a page reload, run the start script again with the same RUN, LIMIT and REF. A run that has stopped stays stopped. A new RUN starts its own count from nothing, so take what the last one spent off LIMIT.

Afterwards set the lane's ceiling back: `__angelBench.ceiling = 0`.

## Judging

`node tools/sim/proof/judge.mjs <folder of parts> <out folder> <folder of private records>...` The out folder must be outside any repo. Judge from `sheets/` alone; `words/` has the plans' reasons, which give the intent arm away. `key.json` says which plan is which, `facts.json` what code counted. The intents it finds in a reason are a rough word match. A turn whose packet isn't in the records is named with the file to fetch.

## What to keep in mind when reading the results

- The nature arms change only the mind block. In a real game a changed Discipline or Mind also changes other parts of the packet (what its allies did, flanking).
- Each turn is planned alone, so whether an intent is *kept* from turn to turn isn't tested.
- The skeleton's post is taken to be where the fight found it; the saved fights have no guarded place.
