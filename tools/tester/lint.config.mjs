/* The same lint rules as the module's own (tools/lint), over the tester. Run by test.mjs: `it` outside its block (referee.mjs) was only seen live, on a croak and a cast (2026-12-25). */
import base from "../lint/eslint.config.mjs";
const more = ["process", "globalThis", "URLSearchParams", "Buffer", "Combat", "Item", "ActiveEffect", "Region", "Macro", "User", "AbortSignal"];
/* boot.js is the body of a macro, not a file of its own */
export default [{ ignores: ["**/*.js"] }, ...base.map(c => ({ ...c, files: ["tools/tester/*.mjs"], languageOptions: { ...c.languageOptions, globals: { ...c.languageOptions.globals, ...Object.fromEntries(more.map(g => [g, "readonly"])) } } }))];
