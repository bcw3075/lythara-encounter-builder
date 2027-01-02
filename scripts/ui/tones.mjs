/* The two tones (0.87.10; Rhea's pick, 2027-01-01: "Bells"): a low pair when it is a player's turn, three quick high ones when they are asked something (a reaction, a save). Made on the spot, no
   file; at the volume of Foundry's interface sounds. Before the page's first click a browser plays nothing. */
let own = null;
function out() {
  const ctx = game.audio?.interface ?? (own ??= new window.AudioContext()); if (ctx.state === "suspended") ctx.resume?.();
  const g = ctx.createGain(); g.gain.value = ctx === own ? Number(game.settings.get("core", "globalInterfaceVolume")) || 0 : 1; g.connect(ctx.gainNode ?? ctx.destination); return { ctx, g };
}
function bell({ ctx, g }, f, t, v) {
  for (const [k, len, part] of [[1, 1.5, 1], [2.01, .9, .35], [3.02, .5, .15]]) { const o = ctx.createOscillator(), a = ctx.createGain(), n = ctx.currentTime + t;
    o.type = "sine"; o.frequency.setValueAtTime(f * k, n); a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(v * part, n + .012); a.gain.exponentialRampToValueAtTime(.0008, n + len); o.connect(a).connect(g); o.start(n); o.stop(n + len + .05); }
}
const TONES = { turn: [[523, 0, .5], [784, .18, .5]], next: [[523, 0, .18]], ask: [[1175, 0, .4], [1175, .13, .4], [1568, .26, .4]] };
export const played = [];   /* what this page played last, for the tests */
export function tone(kind) { try { played.push({ kind, at: Date.now() }); if (played.length > 20) played.shift(); const o = out(); for (const [f, t, v] of TONES[kind] ?? []) bell(o, f, t, v); } catch (e) { console.warn("lythara-encounter-builder | tone", e); } }
