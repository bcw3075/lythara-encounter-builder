/* Starts the decision bench on the bridge's own page (PF2 Test only): run through run_script with REF, a commit of this repo, and RUN, a folder name. */
const base = `https://raw.githubusercontent.com/bcw3075/lythara-encounter-builder/${REF}/`, blob = {};
const load = async (f, names = {}) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); let t = await r.text(); for (const [a, b] of Object.entries(names)) t = t.replaceAll(`from "${a}"`, `from "${b}"`); return URL.createObjectURL(new Blob([t], { type: "text/javascript" })); };
blob.check = await load("tools/bench/check.mjs"); blob.facts = await load("tools/bench/facts.mjs"); blob.arms = await load("tools/bench/arms.mjs", { "./facts.mjs": blob.facts }); blob.make = await load("tools/bench/make.mjs", { "./facts.mjs": blob.facts }); blob.bench = await load("tools/bench/bench.mjs", { "./check.mjs": blob.check, "./arms.mjs": blob.arms, "./make.mjs": blob.make });
/* the thinker's instructions as this commit has them, not as the installed module does */
const mod = f => new URL(foundry.utils.getRoute(`modules/lythara-encounter-builder/scripts/${f}`), location.origin).href;
const P = await import(await load("scripts/prompt.mjs", { "./minds.mjs": mod("minds.mjs"), "./bands.mjs": mod("bands.mjs") })), T = await import(mod("turn.mjs"));
const B = (await import(blob.bench)).start({ run: RUN, prompt: P.promptText({ canDo: Object.keys(T.COSTS), stepKinds: T.STEP_KINDS, maxSteps: 8, tries: 2 }), ceiling: CEILING });
return { ref: REF, version: P.PROMPT_VERSION, chars: B.prompt.length, packets: await B.load() };
