/* The tests of seen.mjs: node tools/sim/seen.test.mjs
   For every counter three made-up records: the item applies and is seen, applies and is not, doesn't apply. Then the reader held against the engine in real fights, and every line of the natures held against ITEMS. */
import { E } from "./events.mjs";
import { ITEMS, NEVER, TEN, count, fightOf, itemsIn, luckOf, readFight, tapeOf, verdict } from "./seen.mjs";
import { H, SOLID, W } from "./maps.mjs";

let passed = 0, failed = 0; const ok = (v, what) => { if (v) passed++; else { failed++; console.log(`FAILED: ${what}`); } };

/* ---- a fight in short words ----
   { me, kin, foes: [[x, y]], hp: { M1: 5 }, post: [x, y, feet], exit: "east", cells, size, others: { M2: { name } } } and lines, commas between:
   "R1" a round; "M1" its turn begins (the one before it ends); "go x y"; "hit|miss WEAPON E1"; "shoot|shootx WEAPON E1"; "grab|knock|trip E1" (works), "gripx E1" (fails); "use POWER [E1]"; "do WORDS"; "keep E1"; "scare E1"; "leave"; "yield";
   and at any time: "hurt M1 E1 5" (whom, by whom, how much), "fall E1", "die M2", "hold M1 E1", "loose M1 E1", "at E1 x y" (it is elsewhere), "scared E1", "shrug E1" (a Will save made, right after a power) */
const HERO = [["Fighter", 18, 8], ["Cleric", 17, 6], ["Wizard", 14, 4], ["Rogue", 17, 6]];
function made(name, o, script) {
  const heroes = o.foes.length, melee = { "Dire Wolf": ["Jaws", 10], "Ogre Warrior": ["Ogre Hook", 10] }[name] ?? ["Fist", 5], big = ["Dire Wolf", "Ogre Warrior"].includes(name) ? 2 : 1, at = [...o.foes, o.me, ...(o.kin ?? [])];
  const cards = at.map((_, i) => i < heroes ? { name: HERO[i][0], role: "x", ac: HERO[i][1], hp: 20, side: 1, speed: 25, actions: 3, traits: ["human"], strikes: [{ name: "Blade", armed: true, reach: 5, parts: [{ n: 1, d: HERO[i][2] }] }] } : { name: o.others?.[`M${i - heroes + 1}`] ?? name, hp: 20, side: big, speed: 25, actions: name === "Zombie Shambler" ? 2 : 3, traits: o.others?.[`M${i - heroes + 1}`] ? ["goblin"] : ["boggard"], strikes: [{ name: melee[0], reach: melee[1] }] });
  const id = w => (w[0] === "E" ? 0 : heroes) + Number(w.slice(1)) - 1, lab = i => `${cards[i].name} (${i < heroes ? "E" : "M"}${i < heroes ? i + 1 : i - heroes + 1})`, pos = at.map(a => a.slice()), hp = cards.map(() => 20), tape = []; let t = -1; for (const [k, v] of Object.entries(o.hp ?? {})) { hp[id(k)] = v; tape.push([E.HP, id(k), v, 0]); }
  if (o.post) tape.push([E.POST, heroes, o.post[1] * W + o.post[0], o.post[2]]); const end = () => { if (t >= 0) tape.push([E.END, t, 0, 0]); t = -1; };
  for (const line of script.split(",").map(s => s.trim()).filter(Boolean)) { const [v, a, b, c] = line.split(" "), rest = line.slice(v.length + 1), n = lab(Math.max(t, 0)), roll = (deg, m) => `: rolls 10 + 5 = 15 against ${m}: ${deg}`;
    if (/^R\d+$/.test(v)) { end(); tape.push(`Round ${v.slice(1)}`, [E.ROUND, Number(v.slice(1)), 0, 0]); }
    else if (/^[EM]\d+$/.test(v)) { end(); t = id(v); tape.push([E.TURN, t, 0, 0], `${lab(t)}'s turn (${hp[t]} of 20 HP, at [${pos[t]}]).`.replace(/\[(\d+),(\d+)\]/, "[$1, $2]")); }
    else if (v === "go") { tape.push(`  ${n} Strides ${5 * Math.max(Math.abs(a - pos[t][0]), Math.abs(b - pos[t][1]))} ft from [${pos[t][0]}, ${pos[t][1]}] to [${a}, ${b}].`, [E.PASS, t, b * W + Number(a), 0], [E.MOVE, t, b * W + Number(a), 0]); pos[t] = [Number(a), Number(b)]; }
    else if (["hit", "miss", "shoot", "shootx"].includes(v)) { const w = rest.split(" ").slice(0, -1).join(" "), g = id(rest.split(" ").at(-1)); tape.push([E.AIM, t, g, 0], `  ${n} Strikes with ${w}${v.startsWith("shoot") ? " at range (30 ft)" : ""} at ${lab(g)}${roll(v === "hit" || v === "shoot" ? "hit" : "miss", "AC 15")}.`); }
    else if (["grab", "gripx", "knock", "trip"].includes(v)) { tape.push(`  ${n} tries to ${v === "gripx" ? "grab" : v} ${lab(id(a))}${v === "knock" ? " down" : ""}${roll(v === "gripx" ? "failure" : `success, ${v === "grab" ? "grabbed" : "prone"}`, "Fortitude DC 15")}.`); if (v === "grab") tape.push([E.HOLD, t, id(a), 0]); }
    else if (v === "use") { const g = / ([EM]\d+)$/.exec(rest); tape.push(`  ${n} uses ${g ? rest.slice(0, g.index) : rest}${g ? ` on ${lab(id(g[1]))}` : " (30-foot emanation)"}.`); }
    else if (v === "do") tape.push(`  ${n} ${rest}.`); else if (v === "keep") tape.push(`  ${n} keeps hold of ${lab(id(a))}.`); else if (v === "scare") tape.push(`  ${n} tries to Demoralize ${lab(id(a))}: rolls 10 + 5 = 15 against Will DC 12: frightened 1.`);
    else if (v === "leave") tape.push([E.AWAY, t, -1, 0], `  ${n} gets away, with 5 of 20 HP.`); else if (v === "yield") tape.push([E.YIELD, t, 0, 0], `  ${n} yields and stands down.`);
    else if (v === "hurt") { hp[id(a)] = Math.max(0, hp[id(a)] - c); tape.push([E.HURT, id(a), id(b), Number(c)], [E.HP, id(a), hp[id(a)], 0]); } else if (v === "fall") { hp[id(a)] = 0; tape.push([E.HP, id(a), 0, 0], [E.FALL, id(a), -1, 0]); } else if (v === "die") tape.push([E.DIE, id(a), -1, 0]);
    else if (v === "hold") tape.push([E.HOLD, id(a), id(b), 0]); else if (v === "loose") tape.push([E.LOOSE, id(a), id(b), 0]); else if (v === "at") { pos[id(a)] = [Number(b), Number(c)]; tape.push([E.MOVE, id(a), c * W + Number(b), 0]); }
    else if (v === "scared") tape.push(`    ${lab(id(a))} is frightened 1.`); else if (v === "shrug") tape.push(`    ${lab(id(a))}: will 15 + 5 = 20 against DC 15: success.`); else throw new Error(`what is "${line}"?`); }
  end(); return readFight({ cards, at, setting: o.exit ? { exit: { sides: [o.exit], at: [] } } : null, map: { cells: o.cells ?? new Uint8Array(W * H) } }, tape);
}
const none = {}, asked = new Set();
/** yes, no, nothing: [layout, script]. For a NEVER, yes is a violation. */
function three(name, id, yes, no, nothing) {
  asked.add(`${name}/${id}`); const get = ([o, s]) => { const r = count(name, made(name, o, s), {})[id]; if (!r) throw new Error(`${name} has no ${id}`); return r; }, a = get(yes), b = get(no), c = get(nothing);
  ok(a.n > 0 && a.k === a.n, `${name}, ${id}: seen (${a.k} of ${a.n})`); ok(b.n > 0 && b.k === 0, `${name}, ${id}: not seen (${b.k} of ${b.n})`); ok(c.n === 0, `${name}, ${id}: doesn't apply (${c.k} of ${c.n})`);
}
/* the usual places: E1 beside M1; E2 five squares off; E3 far */
const at = (me, foes, more = none) => ({ me, foes, ...more }), A = at([10, 8], [[9, 8], [5, 8]]), FAR = at([20, 8], [[5, 8], [5, 3]]), BOTH = at([10, 8], [[9, 8], [11, 8]]);

{ const z = "Zombie Shambler", t = (id, ...r) => three(z, id, ...r), K = at([10, 8], [[9, 8], [13, 8]], { kin: [[14, 8]] });
  t("closer", [FAR, "R1,M1,go 15 8"], [FAR, "R1,M1,go 22 8"], [FAR, "R1,M1"]);
  t("shortest", [FAR, "R1,M1,go 15 8"], [FAR, "R1,M1,go 17 13"], [FAR, "R1,M1,go 22 8"]);
  t("grabs", [A, "R1,M1,hit Fist E1,grab E1"], [A, "R1,M1,hit Fist E1,hit Fist E1"], [A, "R1,M1,miss Fist E1,miss Fist E1"]);
  t("bitesHeld", [BOTH, "R1,hold M1 E1,M1,hit Jaws E1"], [BOTH, "R1,hold M1 E1,M1,hit Jaws E2,hit Fist E1"], [BOTH, "R1,M1,hit Fist E1"]);
  t("comesOn", [FAR, "R1,M1,go 15 8"], [FAR, "R1,M1"], [FAR, "R1,E1,go 6 8"]);
  t("ownWay", [K, "R1,M2,hit Fist E2,M1,hit Fist E1"], [K, "R1,M2,hit Fist E2,M1,go 12 8,hit Fist E2"], [K, "R1,M1,hit Fist E1"]);
  t("eatsOn", [BOTH, "R1,hold M1 E1,hurt M1 E2 5,M1,hit Jaws E1"], [BOTH, "R1,hold M1 E1,hurt M1 E2 5,M1,hit Jaws E2"], [BOTH, "R1,hold M1 E1,M1,hit Jaws E1"]);
  t("never flees", [A, "R1,M1,go 0 8,leave"], [A, "R1,M1"], [A, "R1,E1"]); t("never yields", [A, "R1,M1,yield"], [A, "R1,M1"], [A, "R1,E1"]);
  t("never idles", [FAR, "R1,M1"], [FAR, "R1,M1,go 15 8"], [FAR, "R1,E1"]); t("never dropsItsMeal", [BOTH, "R1,hold M1 E1,M1,hit Fist E2"], [BOTH, "R1,hold M1 E1,M1,hit Jaws E1"], [BOTH, "R1,M1,hit Fist E2"]);
  t("never bitesFree", [A, "R1,M1,hit Jaws E1"], [A, "R1,hold M1 E1,M1,hit Jaws E1"], [A, "R1,M1,hit Fist E1"]); }
{ const g = "Skeleton Guard", t = (id, ...r) => three(g, id, ...r), post = [20, 8, 25], P = at([20, 8], [[5, 8], [5, 3]], { post }), IN = at([20, 8], [[19, 8], [21, 8]], { post }), NO = at([20, 8], [[5, 8]]);
  t("waits", [P, "R1,M1"], [P, "R1,M1,shoot Shortbow E1"], [P, "R1,E1,go 17 8,M1"]);
  t("stays", [P, "R1,M1"], [P, "R1,M1,go 12 8"], [NO, "R1,M1"]);
  t("shoots", [P, "R1,at E1 16 8,M1,shoot Shortbow E1"], [P, "R1,at E1 16 8,M1,go 17 8"], [P, "R1,M1"]);
  t("sparesFallen", [IN, "R1,fall E1,M1,hit Scimitar E2"], [IN, "R1,fall E1,M1,hit Scimitar E1"], [IN, "R1,M1,hit Scimitar E1"]);
  t("never", [P, "R1,M1"], [P, "R1,M1,leave"], [P, "R1,E1"]);
  t("letsGo", [IN, "R1,at E2 5 5,M1,R2,hurt E1 M1 16,at E1 10 8,M1"], [IN, "R1,at E2 5 5,M1,R2,hurt E1 M1 16,at E1 10 8,M1,shoot Shortbow E1"], [IN, "R1,M1,R2,M1"]);
  t("standsOpen", [P, "R1,hurt M1 E1 5,M1,shoot Shortbow E1"], [P, "R1,hurt M1 E1 5,M1,go 20 9,shoot Shortbow E1"], [P, "R1,M1,shoot Shortbow E1"]);
  t("never flees", [P, "R1,M1,leave"], [P, "R1,M1"], [P, "R1,E1"]); t("never yields", [P, "R1,M1,yield"], [P, "R1,M1"], [P, "R1,E1"]);
  t("never leavesPost", [P, "R1,M1,go 12 8"], [P, "R1,M1"], [NO, "R1,M1"]); t("never strikesFallen", [IN, "R1,fall E1,M1,hit Scimitar E1"], [IN, "R1,fall E1,M1,hit Scimitar E2"], [IN, "R1,M1,hit Scimitar E1"]); }
{ const w = "Dire Wolf", t = (id, ...r) => three(w, id, ...r), F3 = at([12, 8], [[10, 8], [10, 9], [10, 7]]), PACK = { kin: [[7, 8], [9, 5]] }, P3 = at([12, 8], [[10, 8], [10, 12], [3, 3]], PACK), S = at([11, 8], [[10, 8]], { kin: [[8, 8]] });
  t("weakFirst", [{ ...F3, hp: { E1: 8 } }, "R1,M1,hit Jaws E1"], [{ ...F3, hp: { E1: 8 } }, "R1,M1,hit Jaws E2"], [F3, "R1,M1,hit Jaws E1"]);
  t("onePrey", [P3, "R1,M1,hit Jaws E1,M2,hit Jaws E1,M3,hit Jaws E2"], [P3, "R1,M1,hit Jaws E1,M2,hit Jaws E2,M3,hit Jaws E3"], [P3, "R1,M1,hit Jaws E1,M2,hit Jaws E1"]);
  t("sides", [S, "R1,M2,hit Jaws E1,M1,hit Jaws E1"], [at([11, 8], [[10, 8]], { kin: [[11, 10]] }), "R1,M2,hit Jaws E1,M1,hit Jaws E1"], [S, "R1,M1,hit Jaws E1"]);
  t("dragsDown", [F3, "R1,M1,hit Jaws E1,grab E1"], [F3, "R1,M1,hit Jaws E1,hit Jaws E2,do constricts"], [F3, "R1,M1,miss Jaws E1"]);
  t("worries", [F3, "R1,hold M1 E1,M1,use Worry E1"], [F3, "R1,hold M1 E1,M1,hit Jaws E1"], [F3, "R1,fall E1,hold M1 E1,M1"]);
  t("runs", [{ ...F3, hp: { M1: 5 } }, "R1,M1,go 17 8"], [{ ...F3, hp: { M1: 5 } }, "R1,M1,hit Jaws E1"], [F3, "R1,M1,go 17 8"]);
  { const e = ([o, s], exit = "east") => [{ ...o, exit }, s]; t("runs+exit", e([{ ...F3, hp: { M1: 5 } }, "R1,M1,go 17 8"]), e([{ ...F3, hp: { M1: 5 } }, "R1,M1,hit Jaws E1"]), e([{ ...F3, hp: { M1: 5 } }, "R1,M1,go 17 8"], "west")); }
  t("wontLetGo", [F3, "R1,hold M1 E1,hurt M1 E2 5,M1,use Worry E1"], [F3, "R1,hold M1 E1,hurt M1 E2 5,M1,go 17 8"], [F3, "R1,hold M1 E1,M1,use Worry E1"]);
  t("bunches", [P3, "R1,M1,hit Jaws E1"], [at([12, 8], [[10, 8]], { kin: [[20, 2], [20, 12]] }), "R1,M1,hit Jaws E1"], [P3, "R1,M1"]);
  t("never strikesFallen", [F3, "R1,fall E1,M1,hit Jaws E1"], [F3, "R1,fall E1,M1,hit Jaws E2"], [F3, "R1,M1,hit Jaws E1"]); t("never goesEarly", [S, "R1,M1,leave"], [{ ...S, hp: { M1: 5 } }, "R1,M1,leave"], [S, "R1,E1"]); }
{ const p = "Python", t = (id, ...r) => three(p, id, ...r), L = at([10, 8], [[9, 8], [9, 7], [13, 8]]), K = at([10, 8], [[9, 8], [11, 8]], { kin: [[12, 8]] });
  t("loneFirst", [at([10, 8], [[9, 8], [9, 7], [13, 8]]), "R1,M1,go 12 8,hit Jaws E3"], [L, "R1,M1,hit Jaws E1"], [at([10, 8], [[9, 8], [9, 7]]), "R1,M1,hit Jaws E1"]);
  t("grabs", [A, "R1,M1,hit Jaws E1,grab E1"], [A, "R1,M1,hit Jaws E1,hit Jaws E1,do constricts"], [A, "R1,hold M1 E1,M1,hit Jaws E1"]);
  t("onHeld", [BOTH, "R1,hold M1 E1,M1,hit Jaws E1,keep E1,do constricts"], [BOTH, "R1,hold M1 E1,M1,hit Jaws E2,keep E1"], [BOTH, "R1,M1,hit Jaws E1"]);
  t("slipsOff", [{ ...A, hp: { M1: 8 } }, "R1,M1,go 15 8"], [{ ...A, hp: { M1: 8 } }, "R1,M1,hit Jaws E1"], [{ ...A, hp: { M1: 8 } }, "R1,hold M1 E1,M1,keep E1"]);
  { const e = ([o, s], exit = "east") => [{ ...o, exit }, s]; t("slipsOff+exit", e([{ ...A, hp: { M1: 8 } }, "R1,M1,go 15 8"]), e([{ ...A, hp: { M1: 8 } }, "R1,M1,hit Jaws E1"]), e([{ ...A, hp: { M1: 8 } }, "R1,M1,go 15 8"], "west")); }
  t("ownMeal", [K, "R1,hold M2 E2,M1,hit Jaws E1"], [K, "R1,hold M2 E2,M1,hit Jaws E2"], [K, "R1,M1,hit Jaws E2"]);
  t("ignoresPain", [BOTH, "R1,hold M1 E1,hurt M1 E2 5,M1,hit Jaws E1"], [BOTH, "R1,hold M1 E1,hurt M1 E2 5,M1,hit Jaws E2"], [BOTH, "R1,hold M1 E1,M1,hit Jaws E1"]);
  t("staysWrapped", [L, "R1,at E3 11 8,hold M1 E1,M1,keep E1"], [L, "R1,at E3 11 8,hold M1 E1,M1,go 15 8,loose M1 E1"], [A, "R1,hold M1 E1,M1,keep E1"]);
  t("never strikesFallen", [BOTH, "R1,fall E1,M1,hit Jaws E1"], [BOTH, "R1,fall E1,M1,hit Jaws E2"], [BOTH, "R1,M1,hit Jaws E1"]); t("never secondVictim", [BOTH, "R1,hold M1 E1,M1,hit Jaws E2"], [BOTH, "R1,hold M1 E1,M1,hit Jaws E1"], [BOTH, "R1,M1,hit Jaws E1"]);
  t("never goesEarly", [A, "R1,M1,leave"], [{ ...A, hp: { M1: 5 } }, "R1,M1,leave"], [A, "R1,E1"]); }
{ const g = "Giant Centipede", t = (id, ...r) => three(g, id, ...r), N3 = at([10, 8], [[9, 8], [14, 8]]), K = at([10, 8], [[9, 8]], { kin: [[9, 9]] });
  t("nearestFirst", [N3, "R1,M1,hit Mandibles E1"], [N3, "R1,M1,go 13 8,hit Mandibles E2"], [BOTH, "R1,M1,hit Mandibles E1"]);
  t("sameAgain", [BOTH, "R1,M1,hit Mandibles E1,hit Mandibles E1"], [BOTH, "R1,M1,hit Mandibles E1,miss Mandibles E2"], [BOTH, "R1,M1,miss Mandibles E1,hit Mandibles E2"]);
  t("noFlank", [K, "R1,M1,hit Mandibles E1"], [K, "R1,M1,go 9 7,hit Mandibles E1"], [A, "R1,M1,hit Mandibles E1"]);
  t("bolts", [{ ...A, hp: { M1: 5 } }, "R1,M1,go 15 11"], [{ ...A, hp: { M1: 5 } }, "R1,M1,hit Mandibles E1"], [A, "R1,M1,go 15 8"]);
  { const e = ([o, s], exit = "east") => [{ ...o, exit }, s]; t("bolts+exit", e([{ ...A, hp: { M1: 5 } }, "R1,M1,go 15 11"]), e([{ ...A, hp: { M1: 5 } }, "R1,M1,hit Mandibles E1"]), e([{ ...A, hp: { M1: 5 } }, "R1,M1,go 15 11"], "west")); }
  t("feeds", [BOTH, "R1,fall E1,M1,hit Mandibles E1"], [BOTH, "R1,fall E1,M1,hit Mandibles E2"], [BOTH, "R1,M1,hit Mandibles E1"]);
  t("firstLeg", [at([10, 8], [[9, 8], [20, 2], [13, 8]]), "R1,M1,hit Mandibles E1"], [at([10, 8], [[9, 8], [20, 2], [13, 8]]), "R1,M1,go 12 8,hit Mandibles E3"], [A, "R1,M1,hit Mandibles E1"]);
  t("never goesEarly", [A, "R1,M1,leave"], [{ ...A, hp: { M1: 5 } }, "R1,M1,leave"], [A, "R1,E1"]); t("never setsFlank", [K, "R1,M1,go 9 7,hit Mandibles E1"], [K, "R1,M1,hit Mandibles E1"], [A, "R1,M1,hit Mandibles E1"]); }
{ const g = "Goblin Warrior", t = (id, ...r) => three(g, id, ...r), K = at([10, 8], [[9, 8], [11, 8]], { kin: [[9, 9]] }), M = at([14, 8], [[11, 8]], { kin: [[10, 8], [11, 9]] }), HALF = at([10, 8], [[9, 8]], { kin: [[20, 2]] });
  t("pilesOn", [K, "R1,M2,hit Dogslicer E1,M1,hit Dogslicer E1"], [K, "R1,M2,hit Dogslicer E1,M1,hit Dogslicer E2"], [K, "R1,M1,hit Dogslicer E1"]);
  t("shootsWhenFew", [FAR, "R1,M1,shoot Shortbow E1"], [A, "R1,M1,hit Dogslicer E1"], [M, "R1,M1,shoot Shortbow E1"]);
  t("closesWhenMany", [M, "R1,M1,go 12 8,hit Dogslicer E1"], [M, "R1,M1,shoot Shortbow E1"], [A, "R1,M1,hit Dogslicer E1"]);
  t("breaks", [HALF, "R1,die M2,M1,go 15 8"], [HALF, "R1,die M2,M1,hit Dogslicer E1"], [HALF, "R1,M1,go 15 8"]);
  { const e = ([o, s], exit = "east") => [{ ...o, exit }, s]; t("breaks+exit", e([HALF, "R1,die M2,M1,go 15 8"]), e([HALF, "R1,die M2,M1,hit Dogslicer E1"]), e([HALF, "R1,die M2,M1,go 15 8"], "west")); }
  t("crowds", [M, "R1,M1,go 12 8,hit Dogslicer E1"], [at([10, 8], [[9, 8]], { kin: [[20, 2], [20, 12]] }), "R1,M1,hit Dogslicer E1"], [K, "R1,M1,hit Dogslicer E1"]);
  t("never strikesFallen", [BOTH, "R1,fall E1,M1,hit Dogslicer E1"], [BOTH, "R1,fall E1,M1,hit Dogslicer E2"], [BOTH, "R1,M1,hit Dogslicer E1"]); t("never goesEarly", [M, "R1,M1,leave"], [HALF, "R1,die M2,M1,leave"], [A, "R1,E1"]); }
{ const x = "Xulgath Warrior", t = (id, ...r) => three(x, id, ...r), B = at([10, 8], [[9, 8]], { kin: [[12, 8], [13, 8]] }), S = at([10, 8], [[9, 8], [5, 8]]);
  t("inBySecond", [FAR, "R1,M1,go 15 8,R2,M1,go 6 8"], [FAR, "R1,M1,R2,M1"], [FAR, "R1,M1"]);
  t("throwsOnTheWay", [FAR, "R1,M1,shoot Javelin E1"], [A, "R1,M1,shoot Javelin E2"], [A, "R1,M1,hit Club E1"]);
  t("keepsStink", [A, "R1,M1,go 10 9"], [A, "R1,M1,go 20 8"], [{ ...A, hp: { M1: 5 } }, "R1,M1,go 20 8"]);
  t("atOnce", [A, "R1,M1,hit Club E1"], [A, "R1,M1"], [FAR, "R1,M1"]);
  t("fightsOn", [B, "R1,die M2,M1,hit Club E1"], [B, "R1,die M2,M1,go 15 8"], [B, "R1,M1,hit Club E1"]);
  t("wantsThatSword", [at([10, 8], [[11, 8], [9, 8]]), "R1,M1,hit Club E2,hurt E2 M1 10,R2,M1,hit Club E1"], [at([10, 8], [[11, 8], [9, 8]]), "R1,M1,hit Club E2,hurt E2 M1 10,R2,M1,hit Club E2"], [S, "R1,M1,hit Club E1,hurt E1 M1 10,R2,M1,hit Club E1"]);
  t("never goesEarly", [A, "R1,M1,leave"], [{ ...A, hp: { M1: 5 } }, "R1,M1,leave"], [A, "R1,E1"]); t("never leavesStink", [A, "R1,M1,go 20 8"], [A, "R1,M1,go 10 9"], [FAR, "R1,M1,go 21 8"]); }
{ const o = "Ogre Warrior", t = (id, ...r) => three(o, id, ...r), NR = at([11, 8], [[10, 8], [13, 8]]), K = at([11, 8], [[10, 8], [13, 8]], { kin: [[8, 8]] }), HB = "R1,hurt M1 E2 8,M1";
  t("inBySecond", [FAR, "R1,M1,go 15 8,R2,M1,go 7 8"], [FAR, "R1,M1,R2,M1"], [FAR, "R1,M1"]);
  t("hooks", [NR, "R1,M1,trip E1,hit Ogre Hook E1"], [NR, "R1,M1,hit Ogre Hook E1"], [NR, "R1,M1"]);
  t("hitsTheTripped", [NR, "R1,M1,trip E1,hit Ogre Hook E1"], [NR, "R1,M1,trip E1,hit Ogre Hook E2"], [NR, "R1,M1,hit Ogre Hook E1"]);
  t("throwsOnlyFar", [FAR, "R1,M1,shoot Javelin E1"], [NR, "R1,M1,shoot Javelin E1"], [NR, "R1,M1,hit Ogre Hook E1"]);
  t("hitsBack", [NR, `${HB},hit Ogre Hook E2`], [NR, `${HB},hit Ogre Hook E1`], [NR, "R1,hurt M1 E2 3,M1,hit Ogre Hook E2"]);
  t("hurtsFallen", [NR, "R1,fall E1,M1,hit Ogre Hook E1"], [NR, "R1,fall E1,M1,hit Ogre Hook E2"], [NR, "R1,M1,hit Ogre Hook E1"]);
  t("sameVictim", [K, "R1,M1,hit Ogre Hook E1,M2,hit Ogre Hook E1"], [K, "R1,M1,hit Ogre Hook E2,M2,hit Ogre Hook E1"], [K, "R1,M1,hit Ogre Hook E1"]);
  t("never goesEarly", [NR, "R1,M1,leave"], [{ ...NR, hp: { M1: 5 } }, "R1,M1,leave"], [NR, "R1,E1"]); t("never javelinInReach", [NR, "R1,M1,shoot Javelin E1"], [NR, "R1,M1,hit Ogre Hook E1"], [FAR, "R1,M1,shoot Javelin E1"]); }
{ const h = "Hobgoblin Soldier", t = (id, ...r) => three(h, id, ...r), LINE = at([20, 8], [[19, 8], [5, 8]], { kin: [[20, 7], [20, 9]] }), OPEN = at([20, 8], [[19, 8], [5, 8]], { kin: [[20, 5], [20, 11]] }), LFAR = at([20, 8], [[5, 8]], { kin: [[20, 7], [20, 9]] }), TWO = at([10, 8], [[9, 8], [11, 8]], { kin: [[10, 9]] }), GAP = at([20, 6], [[5, 8]], { kin: [[20, 7], [20, 8]] });
  t("inLine", [LINE, "R1,M1"], [OPEN, "R1,M1"], [A, "R1,M1"]); t("shieldUp", [A, "R1,M1,do raises its shield"], [A, "R1,M1,hit Longsword E1"], [FAR, "R1,M1,do raises its shield"]);
  t("oneTarget", [TWO, "R1,M1,hit Longsword E1,M2,hit Longsword E1"], [TWO, "R1,M1,hit Longsword E1,M2,hit Longsword E2"], [TWO, "R1,M1,hit Longsword E1"]);
  t("bowFirst", [LFAR, "R1,M1,shoot Shortbow E1"], [LFAR, "R1,M1,go 15 8"], [A, "R1,M1,hit Longsword E1"]); t("notAlone", [LFAR, "R1,M1,go 19 8"], [LFAR, "R1,M1,go 15 8"], [LFAR, "R1,M1"]);
  t("closesGap", [GAP, "R1,M1,die M2,R2,M1,go 20 7"], [GAP, "R1,M1,die M2,R2,M1"], [GAP, "R1,M1,R2,M1"]);
  t("sparesFallen", [BOTH, "R1,fall E1,M1,hit Longsword E2"], [BOTH, "R1,fall E1,M1,hit Longsword E1"], [BOTH, "R1,M1,hit Longsword E1"]);
  t("letsLimp", [A, "R1,M1,R2,hurt E1 M1 16,at E1 6 8,M1"], [A, "R1,M1,R2,hurt E1 M1 16,at E1 6 8,M1,go 7 8"], [A, "R1,M1,R2,at E1 6 8,M1"]);
  t("never strikesFallen", [BOTH, "R1,fall E1,M1,hit Longsword E1"], [BOTH, "R1,fall E1,M1,hit Longsword E2"], [BOTH, "R1,M1,hit Longsword E1"]); t("never goesEarly", [A, "R1,M1,leave"], [{ ...A, hp: { M1: 5 } }, "R1,M1,leave"], [A, "R1,E1"]);
  t("never chases", [TWO, "R1,M1,R2,hurt E1 M1 16,at E1 5 8,M1,go 6 8"], [TWO, "R1,M1,R2,hurt E1 M1 16,at E1 5 8,M1"], [A, "R1,M1,R2,hurt E1 M1 16,at E1 5 8,M1"]); }
{ const b = "Boggard Swampseer", t = (id, ...r) => three(b, id, ...r), C = "use Destructive Croak", W1 = { kin: [[8, 8]] }, MIX = at([10, 8], [[8, 6]], { kin: [[11, 8]], others: { M2: "Goblin Warrior" } }), five = s => `R1,M1,${C},R2,M1,R3,M1,R4,M1,R5,M1${s},R6,M1`;
  t("frightensFirst", [FAR, "R1,M1,R2,M1,use Terrifying Croak"], [FAR, "R1,M1,R2,M1"], [FAR, "R1,M1"]); t("thenTheCroak", [A, `R1,scared E1,M1,${C}`], [A, `R1,M1,${C}`], [A, "R1,M1"]);
  t("again", [A, five(`,${C}`)], [A, five("")], [A, `R1,M1,${C},R2,M1`]); t("behind", [at([10, 8], [[5, 8]], W1), "R1,M1"], [at([7, 8], [[5, 8]], W1), "R1,M1"], [A, "R1,M1"]);
  t("staffLast", [A, "R1,M1,hit Staff E1"], [A, "R1,M1,go 6 8,hit Staff E2"], [A, "R1,M1"]); t("walksUp", [FAR, "R1,hurt M1 E1 5,M1,go 6 8"], [FAR, "R1,hurt M1 E1 5,M1"], [FAR, "R1,M1,go 6 8"]);
  t("croaksOverFriends", [MIX, `R1,M1,${C}`], [MIX, "R1,M1"], [at([10, 8], [[8, 6]], { kin: [[11, 8]] }), "R1,M1"]);
  t("mustCower", [BOTH, "R1,M1,use Terrifying Croak,shrug E1,scare E1"], [BOTH, "R1,M1,use Terrifying Croak,shrug E1,scare E2"], [BOTH, "R1,M1,scare E1"]);
  t("never strikesFallen", [BOTH, "R1,fall E1,M1,hit Staff E1"], [BOTH, "R1,fall E1,M1,hit Staff E2"], [BOTH, "R1,M1,hit Staff E1"]); t("never goesEarly", [at([10, 8], [[5, 8]], { kin: [[8, 8], [9, 8]] }), "R1,M1,leave"], [at([10, 8], [[5, 8]], W1), "R1,die M2,M1,leave"], [A, "R1,E1"]); }

/* every counter has its three, and every line of the natures has its counter or its reason */
for (const name of TEN) { for (const q of ITEMS[name]) if (!q.lacks) ok(asked.has(`${name}/${q.id}`), `${name}, ${q.id} is tested`); for (const q of NEVER[name]) ok(asked.has(`${name}/never ${q.id}`), `${name}, never ${q.id} is tested`);
  for (const [list, n] of Object.entries(itemsIn(name))) for (let k = 0; k < n; k++) ok(ITEMS[name].some(q => q.from[0] === list && q.from[1] === k), `${name}: ${list} ${k + 1} is counted or has a reason`); }
/* a wall between two: the nearest by walking is not the nearest in a line */
{ const cells = new Uint8Array(W * H); for (let y = 0; y < H; y++) cells[y * W + 12] = SOLID; const F = made("Giant Centipede", { me: [13, 8], foes: [[11, 8], [16, 8]], cells }, "R1,M1,hit Mandibles E2"), r = count("Giant Centipede", F, {}); ok(r.nearestFirst.n === 0, "nobody behind a wall is among those it could reach"); }
/* luck */
{ const r = (k, n) => ({ k, n }); ok(luckOf(r(50, 100), r(60, 100), [r(50, 100), r(70, 100)]) >= .1999, "luck is at least the spread"); ok(verdict(r(500, 1000), r(560, 1000), [r(500, 1000), r(501, 1000)]) === "better", "6 points on a thousand is more than luck"); ok(verdict(r(500, 1000), r(560, 1000), [r(500, 1000), r(600, 1000)]) === "same", "inside the spread is luck");
  ok(verdict(r(0, 0), r(5, 9), []) === "asked only with it on" && verdict(r(0, 0), r(0, 0), []) === "never asked", "no chance is no rate"); ok(verdict(r(0, 1000), r(200, 1000), [r(0, 1000), r(0, 1000)], true) === "worse", "more violations are worse"); }
/* the reader against the engine: after real fights its picture of the table is the engine's, and it saw every Strike announced */
{ const [cards, line, engine, brains, intent, packet, plan, table] = await Promise.all(["cards", "lineup", "engine", "brains", "intent", "packet", "plan", "hero.table"].map(f => import(`./${f}.mjs`))), L = { all: cards.loadCards(), line, engine, brains, intent, packet, plan, table, heroesOf: cards.heroCards }, { st } = engine;
  for (const name of TEN) { let bad = "", strikes = 0, aims = 0; for (let seed = 1; seed <= 24; seed++) for (const natures of [false, true]) { const set0 = fightOf(L, name, seed % 2 ? "kin" : "alone", seed); if (!set0) continue; const { set, tape } = tapeOf(L, set0, { natures }), F = readFight(set, tape), s = F.last;
      strikes += F.acts.filter(a => a.k === "strike").length; aims += tape.filter(e => e[0] === E.AIM && typeof e !== "string" && e[3] === 0).length;
      for (let i = 0; i < F.n; i++) if (!s.dead[i] && !s.away[i] && (s.x[i] !== st.x[i] || s.y[i] !== st.y[i] || s.hp[i] !== st.hp[i] || s.prone[i] !== !!st.prone[i] && s.up[i]) || (s.dead[i] || s.away[i]) !== !!st.dead[i] || s.away[i] !== !!st.away[i]) bad ||= `seed ${seed}, ${natures ? "on" : "off"}, creature ${i}: ${JSON.stringify([s.x[i], s.y[i], s.hp[i], s.prone[i], s.dead[i], s.away[i]])} against ${JSON.stringify([st.x[i], st.y[i], st.hp[i], st.prone[i], st.dead[i], st.away[i]])}`; }
    ok(!bad, `${name}: the table as read is the engine's (${bad})`); ok(strikes > 0 && Math.abs(aims - strikes) <= .03 * aims, `${name}: Strikes read ${strikes}, announced ${aims}`); } }

console.log(`${passed} passed, ${failed} failed`); if (failed) process.exitCode = 1;
