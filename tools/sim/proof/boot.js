/* Loads the proof on the bridge's own page (PF2 Test only) and sends nothing. Run through run_script with REF, a commit of this repo, RUN, a new short
   name, CEILING, the bridge's own count so far plus what may be spent, LIMIT, this run's own dollars, and N, how many turns (90 when left out). README.md has the exact script. */
if (game.world.id !== "pf2-test") throw new Error("PF2 Test only.");
const base = `https://raw.githubusercontent.com/bcw3075/lythara-encounter-builder/${REF}/`;
const text = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.text(); };
const load = async (f, names = {}) => { let t = await text(f); for (const [a, b] of Object.entries(names)) { if (!t.includes(`from "${a}"`)) throw new Error(`${f} doesn't import ${a}`); t = t.replaceAll(`from "${a}"`, `from "${b}"`); } return URL.createObjectURL(new Blob([t], { type: "text/javascript" })); };
const mod = f => new URL(foundry.utils.getRoute(`modules/lythara-encounter-builder/scripts/${f}`), location.origin).href;
/* the thinker's instructions as this commit has them; what they are built from comes from the installed module, as in the old bench */
const P = await import(await load("scripts/prompt.mjs", { "./minds.mjs": mod("minds.mjs"), "./bands.mjs": mod("bands.mjs") })), T = await import(mod("turn.mjs"));
const arms = await load("tools/sim/proof/arms.mjs", { "../../../scripts/minds.mjs": mod("minds.mjs") });
const { start } = await import(await load("tools/sim/proof/proof.mjs", { "./arms.mjs": arms }));
const K = await start({ run: RUN, ref: REF, ceiling: CEILING, limit: LIMIT, ...(typeof N === "number" ? { n: N } : {}), natures: JSON.parse(await text("tools/sim/natures/first-ten.json")), prompt: P.promptText({ canDo: Object.keys(T.COSTS), stepKinds: T.STEP_KINDS, maxSteps: 8, tries: 2 }) });
return { ref: REF, module: game.modules.get("lythara-encounter-builder")?.version, promptVersion: P.PROMPT_VERSION, ...K.creatures(), ...K.sizes(), status: K.status() };
