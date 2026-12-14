import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (file) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
const placement = read("components/teacher/PlacementManager.tsx");
const client = read("lib/realm-progress-compat.ts");
const destination = read("lib/student-destination.ts");
const home = read("app/home/page.tsx");
const progressSync = read("lib/student-progress-sync.ts");
const migration = read("supabase/migrations/20260813130000_ground_level_skips_pretest.sql");

assert.match(placement, /if \(level === "Prep" && !isFirstLevelPretestEnabled\(realmId, level\)\) return "ground_week1"/);
assert.match(placement, /entryModesForLevel\(realmId, level\)/);
assert.match(placement, /\(level !== "Prep" \|\| isFirstLevelPretestEnabled\(realmId, level\)\) \? <button onClick=\{\(\) => onResetPretest\(s\)\}/);
assert.match(client, /assignedLevel === "Prep"[\s\S]*\? "ground_week1"/);
assert.match(destination, /buildGroundFirstLessonRoute[\s\S]*yearLabel: "Prep", week: 1, lessonNumber: 1, realmId: "number"/);
assert.match(home, /router.push\(resolveStudentDestination\(/);
assert.doesNotMatch(home, /buildGroundFirstLessonRoute/);
assert.match(migration, /student_realm_placement_ground_entry_check/);
assert.match(migration, /Ground Level does not use a pre-test/);
assert.match(migration, /not exists \([\s\S]*student_lesson_attempts/);
assert.match(migration, /not exists \([\s\S]*student_weekly_quiz_attempts/);
assert.match(migration, /not exists \([\s\S]*student_realm_assessments/);
// Skip pre-test and Ground Week 1 both place a learner straight away; being placed must not count as
// having seen the welcome, or a new class skips it on their first sign-in.
assert.match(progressSync, /introSeenFromHistoricalProgress = compatRows\.some\(\s*\(row\) => row\.pretest_score != null \|\| row\.status === "PASSED"\s*\)/);

console.log("Ground Level entry audit passed: Ground baseline entry, guarded resets, realm-first onboarding and the welcome on first sign-in.");
