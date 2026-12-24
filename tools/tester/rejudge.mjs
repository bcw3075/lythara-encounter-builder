/* An old fight judged again by today's referee, in node: node tools/tester/rejudge.mjs <bout-....json> [--proven]
   --proven: what isn't proven yet is shown with its own weight. The sure replay: a seed plays a fight again, but three pages never keep quite the same time. */
import { readFileSync } from "node:fs";
import { judgeBout, LIMITS, UNPROVEN, whole } from "./ledger.mjs";
const [file, flag] = process.argv.slice(2), rec = whole(JSON.parse(readFileSync(file, "utf8"))), l = judgeBout(rec, LIMITS, flag === "--proven" ? new Set() : UNPROVEN);
console.log(`${rec.id}: ${rec.end}, ${rec.turns.length} turns, ${l.length} findings`); for (const f of l) console.log(`${f.sev}\t${f.check}\t${f.where}\t${f.creature}\t${f.sig}\twant ${JSON.stringify(f.want)}\tgot ${JSON.stringify(f.got)}`);
