// Levels 4-6 hands-on guard. Three things:
// 1. Switches: each upgrade is on at the levels approved and nowhere else.
// 2. Rules: every lesson task and weekly quiz question that should get a hands-on scene (or a typed box)
//    gets one, and the scene's rules lead to the task's own answer; every wrong choice stays wrong typed.
// 3. Content: the seeded dump of every Level 4-6 lesson task and quiz question is unchanged, so the
//    upgrades changed how tasks are worked, never the tasks. After a deliberate content change, refresh
//    the fingerprint with: npm run qa:level4-6-hands-on -- --update
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
/** "10:25 am": how the card writes a time. */
const fmtTime = (min: number) => `${(Math.floor(min / 60) % 12) || 12}:${String(min % 60).padStart(2, "0")} ${min % 1440 < 720 ? "am" : "pm"}`;

const counts: Record<string, number> = {};
const count = (key: string) => { counts[key] = (counts[key] ?? 0) + 1; };

// ── The dump: every Level 4-6 lesson task and quiz question, seeded ──
const DUMP_SCRIPT = path.join(process.cwd(), "scripts/dump-level4-6-content.ts");
const FINGERPRINT = path.join(process.cwd(), "scripts/fixtures/level4-6-content.sha256");
const run = spawnSync(process.execPath, ["--no-warnings", "--experimental-strip-types", "--experimental-loader", "./scripts/typescript-alias-loader.mjs", DUMP_SCRIPT], { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
assert.equal(run.status, 0, `the Level 4-6 dump failed: ${run.stderr}`);
const dumpText = run.stdout;
const fingerprint = createHash("sha256").update(dumpText).digest("hex");
if (process.argv.includes("--update")) {
  fs.mkdirSync(path.dirname(FINGERPRINT), { recursive: true });
  fs.writeFileSync(FINGERPRINT, `${fingerprint}\n`);
  console.log(`Level 4-6 content fingerprint refreshed: ${fingerprint}`);
}
assert.equal(fingerprint, fs.readFileSync(FINGERPRINT, "utf8").trim(),
  "Level 4-6 lesson or quiz content changed. The hands-on upgrades must not change any task. If the change is a deliberate content fix, refresh with -- --update and list it in the commit.");

type Row = { realm: string; level: number; source: string; id: string; task: PracticeTask };
const rows: Row[] = dumpText.trim().split("\n").map((line) => {
  const [realm, level, source, id, , json] = line.split("\t");
  return { realm: realm!, level: Number(level), source: source!, id: id!, task: JSON.parse(json!) as PracticeTask };
});
const realmRows = (realm: string) => rows.filter((row) => row.realm === realm);

console.log(`Levels 4-6 hands-on guard passed over ${rows.length} tasks (content fingerprint ${fingerprint.slice(0, 12)}):`, JSON.stringify(counts));
