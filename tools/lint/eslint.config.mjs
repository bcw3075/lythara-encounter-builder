/* The lint step of the unit tests (0.57.0, EB-32): only the rules that catch real faults in a module with no build step,
   an undefined name, a dead name, a duplicate key or import. Foundry's and PF2e's globals are declared here. */
const G = ["game", "canvas", "ui", "Hooks", "foundry", "CONFIG", "ChatMessage", "Roll", "fromUuid", "fromUuidSync", "Dialog", "Actor", "Item", "Token",
  "JournalEntry", "Folder", "Combat", "Scene", "PIXI", "Ray", "TextEditor", "FilePicker", "CONST", "Application", "document", "window", "console",
  "setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "localStorage", "structuredClone", "fetch", "crypto", "navigator",
  "requestAnimationFrame", "Image", "Audio", "Blob", "URL", "File", "FileReader", "HTMLElement", "Node", "Event", "CustomEvent", "AbortController",
  "globalThis", "queueMicrotask", "btoa", "atob", "TextEncoder", "TextDecoder", "getComputedStyle", "MutationObserver", "ResizeObserver", "DOMParser",
  "location", "Element", "KeyboardEvent", "PointerEvent", "MouseEvent", "Intl"];
export default [{
  files: ["scripts/**/*.mjs"],
  languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: Object.fromEntries(G.map(g => [g, "readonly"])) },
  rules: {
    "no-undef": "error",
    "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }],
    "no-dupe-keys": "error",
    "no-duplicate-imports": "error"
  }
}];
