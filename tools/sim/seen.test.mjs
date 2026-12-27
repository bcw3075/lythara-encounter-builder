/* The tests of seen.mjs: node tools/sim/seen.test.mjs
   For every counter three made-up records: the item applies and is seen, applies and is not, doesn't apply. Then the reader held against the engine in real fights, and every line of the natures held against ITEMS. */
import { E } from "./events.mjs";
import { B, CONFLICTS, FAMILIES, ITEMS, MODES, NEVER, NUMBERS, OLD, SPANS, TEN, USES, agree, count, fightB, fightOf, itemsIn, luckOf, numbersRead, readFight, tapeOf, together, verdict } from "./seen.mjs";
import { H, SOLID, W } from "./maps.mjs";

let passed = 0, failed = 0; const ok = (v, what) => { if (v) passed++; else { failed++; console.log(`FAILED: ${what}`); } };

/* ---- a fight in short words ----
   { me, kin, foes: [[x, y]], hp: { M1: 5 }, post: [x, y, feet], exit: "east", cells, size, others: { M2: { name } } } and lines, commas between:
   "R1" a round; "M1" its turn begins (the one before it ends); "go x y"; "hit|miss WEAPON E1"; "shoot|shootx WEAPON E1"; "grab|knock|trip E1" (works), "gripx E1" (fails); "use POWER [E1]"; "do WORDS"; "keep E1"; "scare E1"; "leave"; "yield";
   and at any time: "hurt M1 E1 5" (whom, by whom, how much), "fall E1", "die M2", "hold M1 E1", "loose M1 E1", "at E1 x y" (it is elsewhere), "scared E1", "shrug E1" (a Will save made, right after a power);
   "slip NAME OF THE MISTAKE" (it shows in this turn), "stand M2" (M2 has yielded), "back M1 M2" (M1 calls back off the map, M2 hears it), "beheaded M2" (M2, the leader, fell) */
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
    else if (v === "scared") tape.push(`    ${lab(id(a))} is frightened 1.`); else if (v === "shrug") tape.push(`    ${lab(id(a))}: will 15 + 5 = 20 against DC 15: success.`); 
    else if (v === "slip") tape.push(`  ${n}'s mistake, ${rest}: ${lab(0)}, because of a cause it saw.`); else if (v === "stand") tape.push([E.YIELD, id(a), 0, 0]); else if (v === "back") tape.push([E.ORDER, id(a), -1, 2], [E.HEARD, id(b), id(a), 0]); else if (v === "beheaded") tape.push([E.LEADER, id(a), -1, 1]); else throw new Error(`what is "${line}"?`); }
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
/* THREE VALUES: every number for a vague word has a low, a middle and a high one in order, and each decides by itself */
for (const k of SPANS) { const [a, b, c] = NUMBERS[k][0]; ok(a < b && b < c, `${k}: low, middle, high`); }
{ const row = (name, o, s) => count(name, made(name, o, s), {}), is = (r, key, n, k, what) => ok(r[key]?.n === n && r[key]?.k === k, `${what}: ${key} ${r[key]?.k} of ${r[key]?.n}, not ${k} of ${n}`), F3 = at([12, 8], [[10, 8], [10, 9], [10, 7]]);
  const w = hp => row("Dire Wolf", { ...F3, hp: { M1: hp } }, "R1,M1,go 17 8"), a = w(12), b = w(9), c = w(6);   /* .6, .45, .3 of its HP left */
  is(a, "runs|BADLY=0", 0, 0, "wolf at .6"); is(a, "runs", 0, 0, "wolf at .6"); is(a, "runs|BADLY=2", 1, 1, "wolf at .6"); is(b, "runs|BADLY=0", 0, 0, "wolf at .45"); is(b, "runs", 1, 1, "wolf at .45"); is(c, "runs|BADLY=0", 1, 1, "wolf at .3");
  /* a third of the pack gone, half, two thirds */
  const P = { ...F3, kin: [[20, 2], [20, 6]] }, g = s => row("Goblin Warrior", { ...P }, `R1,${s}M1,go 17 8`), one = g("die M2,"), two = g("die M2,die M3,"); is(one, "breaks|DOWN=0", 1, 1, "one of three gone"); is(one, "breaks", 0, 0, "one of three gone"); is(two, "breaks", 1, 1, "two of three gone"); is(two, "breaks|DOWN=2", 1, 1, "two of three gone");
  /* near: ten feet off */
  const q = row("Hobgoblin Soldier", at([20, 8], [[5, 8]], { kin: [[17, 8]] }), "R1,M1,go 19 8"); is(q, "notAlone|NEAR=0", 1, 0, "two squares off"); is(q, "notAlone", 1, 1, "two squares off");
  /* A FRIEND'S SQUARE is no place to strike from: a passage two squares high, two ogres in it before this one, the hero behind them. Its hook would reach from the squares they fill */
  const cells = new Uint8Array(W * H).fill(SOLID); for (let x = 0; x < W; x++) cells[8 * W + x] = cells[9 * W + x] = 0; const PASSAGE = { me: [14, 8], foes: [[5, 8]], cells }, full = row("Ogre Warrior", { ...PASSAGE, kin: [[8, 8], [6, 8]] }, "R1,M1,shoot Javelin E1"), clear = row("Ogre Warrior", { ...PASSAGE, kin: [[8, 8]] }, "R1,M1,shoot Javelin E1");
  is(full, "throwsOnlyFar", 1, 1, "the way is full of ogres"); is(full, "throwsOnlyFar|ROOM=old", 1, 0, "the way is full of ogres"); is(clear, "throwsOnlyFar", 1, 0, "it can pass its friend and stop beyond"); is(row("Ogre Warrior", at([11, 8], [[9, 8]], { kin: [[7, 8]] }), "R1,M1,shoot Javelin E1"), "never javelinInReach", 1, 1, "a foe in the hook's reach already, friends or no friends");
  const FARTHER = { me: [14, 8], foes: [[2, 8]], cells }, stones = row("Ogre Warrior", { ...FARTHER, kin: [[10, 8], [8, 8]] }, "R1,M1,shoot Javelin E1"), none2 = row("Ogre Warrior", FARTHER, "R1,M1,shoot Javelin E1"); is(stones, "throwsOnlyFar", 1, 1, "the end is free, but no square to stop in between two Strides"); is(stones, "throwsOnlyFar|ROOM=old", 1, 0, "the end is free"); is(none2, "throwsOnlyFar", 1, 0, "two Strides through an empty passage");
  /* ONE WHO HAS YIELDED is gone from the band; one who took up the fight again would not be */
  const S = at([10, 8], [[5, 8]], { kin: [[8, 8]] }), y = row("Boggard Swampseer", S, "R1,stand M2,M1,leave"); is(y, "never goesEarly", 1, 0, "its only warrior has yielded"); is(y, "never goesEarly|YIELDED=old", 1, 1, "its only warrior has yielded"); is(row("Boggard Swampseer", S, "R1,M1,leave"), "never goesEarly", 1, 1, "its warrior stands");
  /* NAMED MISTAKES: counted both ways */
  const K = at([12, 8], [[10, 8], [10, 12], [3, 3]], { kin: [[7, 8], [9, 5]] }), m = row("Dire Wolf", K, "R1,M1,hit Jaws E1,M2,hit Jaws E2,M3,slip chasing,hit Jaws E3,R2,M1,hit Jaws E1,M2,hit Jaws E1,M3,hit Jaws E1"); is(m, "onePrey", 2, 1, "one wolf runs after another"); is(m, "onePrey|less", 1, 1, "the round of the mistake left out");
  const n = row("Dire Wolf", K, "R1,M1,hit Jaws E1,M2,hit Jaws E2,M3,slip cruelty,hit Jaws E3"); is(n, "onePrey|less", 1, 0, "a mistake that doesn't pull against the item excuses nothing");
  const t = row("Dire Wolf", { ...F3, hp: { M1: 5 } }, "R1,M1,slip tunnel vision,hit Jaws E1"); is(t, "runs", 1, 0, "it stays in its rage"); is(t, "runs|less", 0, 0, "it stays in its rage"); is(t, "runs|BADLY=2|less", 0, 0, "at every value");
  /* ORDERS */
  const o = row("Goblin Warrior", at([14, 8], [[11, 8]], { kin: [[10, 8], [11, 9]] }), "R1,back M2 M1,M1,leave"); is(o, "never goesEarly", 1, 1, "called back"); is(o, "never goesEarly|less", 0, 0, "called back"); is(row("Hobgoblin Soldier", S, "R1,back M2 M1,M1,leave"), "never goesEarly", 1, 0, "its nature leaves on an order"); is(row("Hobgoblin Soldier", S, "R1,M1,back M1 M2,leave"), "never goesEarly", 1, 0, "the leader goes with those it calls back"); is(row("Ogre Warrior", S, "R1,beheaded M2,M1,leave"), "never goesEarly", 1, 0, "its leader has fallen"); is(row("Ogre Warrior", S, "R1,M1,leave"), "never goesEarly", 1, 1, "no leader has");
  { const lv = (l, s) => { const F = made("Ogre Warrior", S, s); F.cards[F.side[1]].level = l; F.cards[F.side[0]].level = 3; return count("Ogre Warrior", F, {}); }; is(lv(4, "R1,die M2,M1,leave"), "never goesEarly", 1, 0, "its boss has fallen"); is(lv(4, "R1,M1,leave"), "never goesEarly", 1, 1, "its boss stands"); is(lv(3, "R1,die M2,M1,leave"), "never goesEarly", 1, 1, "an equal is no boss"); } }
/* the lists name items there are, and the mistakes the record names */
for (const [list, l] of Object.entries({ USES, OLD, CONFLICTS })) for (const name of TEN) for (const key of Object.keys(l[name] ?? {})) ok(ITEMS[name].some(q => q.id === key) || NEVER[name].some(q => `never ${q.id}` === key), `${list}: ${name} has ${key}`);
/* agreement */
{ const r = v => ({ kind: "robust", v }), all = (l, k, v) => { const a = agree(l); ok(a.kind === k && a.v === v, `${l}: ${k} ${v}`); }; all(["better", "better", "better"], "robust", "better"); all(["better", "same", "better"], "depends", undefined); all(["rare", "better", "better"], "thin", "better"); all(["rare", "better", "worse"], "depends", undefined); all(["rare"], "rare", undefined);
  ok(together(r("worse"), r("worse")) === "robust worse", "both families"); ok(together(r("better"), r("same")) === "family: better in A, same in B", "the families differ"); ok(together(r("better"), { kind: "depends" }) === "depends on the threshold", "one flips"); ok(together({ kind: "rare" }, r("same")) === "one family: same in B, too rare in A", "one is rare"); ok(together({ kind: "rare" }, { kind: "thin", v: "same" }) === "too rare", "both are rare"); }
/* luck */
{ const r = (k, n) => ({ k, n }); ok(luckOf(r(50, 100), r(60, 100), [r(50, 100), r(70, 100)]) >= .1999, "luck is at least the spread"); ok(verdict(r(500, 1000), r(560, 1000), [r(500, 1000), r(501, 1000)]) === "better", "6 points on a thousand is more than luck"); ok(verdict(r(500, 1000), r(560, 1000), [r(500, 1000), r(600, 1000)]) === "same", "inside the spread is luck");
  ok(verdict(r(0, 0), r(5, 9), []) === "asked only with it on" && verdict(r(0, 0), r(0, 0), []) === "never asked", "no chance is no rate"); ok(verdict(r(0, 1000), r(200, 1000), [r(0, 1000), r(0, 1000)], true) === "worse", "more violations are worse");
  /* a hundred fights of ten chances each, all ten alike in a fight, are a hundred chances and no thousand */
  const lump = k => ({ n: 1000, k: 10 * k, nn: 100 * 100, nk: 100 * k, kk: 100 * k }), loose = k => ({ n: 1000, k: 10 * k }); ok(luckOf(lump(50), lump(56), [lump(50), lump(50)]) > 3 * luckOf(loose(50), loose(56), [loose(50), loose(50)]), "what hangs together in a fight is no separate chance");
  ok(Math.abs(luckOf(r(500, 1000), r(500, 1000), [r(300, 1000), r(320, 1000)], r(310, 1000)) - 2 * Math.sqrt(.5 / 1000)) < .001, "two runs with natures on: the spread is that of the runs with them off"); }
/* the reader against the engine: after real fights of both families, with every set of switches, its picture of the table is the engine's, and it saw every Strike announced; and no item reads a three-valued number that USES doesn't name */
{ const [cards, line, engine, brains, intent, packet, plan, table] = await Promise.all(["cards", "lineup", "engine", "brains", "intent", "packet", "plan", "hero.table"].map(f => import(`./${f}.mjs`))), L = { all: cards.loadCards(), line, engine, brains, intent, packet, plan, table, heroesOf: cards.heroCards }, { st } = engine, modes = Object.values(MODES);
  for (const name of TEN) { let bad = "", strikes = 0, aims = 0, unnamed = new Set(), wrong = "", made = 0; const keys = [...ITEMS[name].filter(q => !q.lacks).map(q => q.id), ...NEVER[name].map(q => `never ${q.id}`)];
    for (const family of FAMILIES) for (let seed = 1; seed <= 24; seed++) for (const [w, mode] of modes.entries()) { if (w > 1 && seed % 3) continue; const company = seed % 2 ? "kin" : "alone", set0 = (family === "B" ? fightB : fightOf)(L, name, company, seed); if (!set0) continue; const { set, tape } = tapeOf(L, set0, mode), F = readFight(set, tape), s = F.last;
      if (family === "B") { made++; const own = F.side.filter(i => F.cards[i].name === name).length, others = [...new Set(F.side.map(i => F.cards[i].name))].filter(q => q !== name), sq = new Set(); set.cards.forEach((c, i) => { for (let v = 0; v < c.side; v++) for (let u = 0; u < c.side; u++) { const x = set.at[i][0] + u, y = set.at[i][1] + v, q = y * W + x; if (x >= W || y >= H || set.map.cells[q] === SOLID || sq.has(q)) wrong ||= `seed ${seed}: ${c.name} stands on another or in a wall`; sq.add(q); } });
        if (set.map.kind === "open" || company === "kin" && (own < B[name].many[0] || own > B[name].many[1] || !others.length || others.some(q => !B[name].beside.includes(q))) || company === "alone" && (F.side.length !== 1 || own !== 1 || F.foes.length > 3)) wrong ||= `seed ${seed}: ${set.map.kind}, ${own} of ${F.side.length}`; }
      for (const key of keys) for (const k of numbersRead(name, key, F)) if (!USES[name][key]?.includes(k)) unnamed.add(`${key} reads ${k}`);
      strikes += F.acts.filter(a => a.k === "strike").length; aims += tape.filter(e => e[0] === E.AIM && typeof e !== "string" && e[3] === 0).length;
      for (let i = 0; i < F.n; i++) if (!s.dead[i] && !s.away[i] && (s.x[i] !== st.x[i] || s.y[i] !== st.y[i] || s.hp[i] !== st.hp[i] || s.prone[i] !== !!st.prone[i] && s.up[i]) || (s.dead[i] || s.away[i]) !== !!st.dead[i] || s.away[i] !== !!st.away[i]) bad ||= `${family}, seed ${seed}, switches ${w}, creature ${i}: ${JSON.stringify([s.x[i], s.y[i], s.hp[i], s.prone[i], s.dead[i], s.away[i]])} against ${JSON.stringify([st.x[i], st.y[i], st.hp[i], st.prone[i], st.dead[i], st.away[i]])}`; }
    ok(!bad, `${name}: the table as read is the engine's (${bad})`); ok(strikes > 0 && Math.abs(aims - strikes) <= .03 * aims, `${name}: Strikes read ${strikes}, announced ${aims}`); ok(!unnamed.size, `${name}: ${[...unnamed].join(", ")}`); ok(made > 20 && !wrong, `${name}, family B: ${made} fights, ${wrong}`); } }

console.log(`${passed} passed, ${failed} failed`); if (failed) process.exitCode = 1;
