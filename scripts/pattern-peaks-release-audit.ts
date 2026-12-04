import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getPosttestForYearLabel, getPretestForYearLabel } from "@/data/assessments/api";
import { getCurriculumPlan, getGenresForYear } from "@/data/programs/genres";
import { DIAGNOSTIC_STRANDS, diagnosticAvailableWeight } from "@/lib/whole-maths-diagnostic";
import { REALM_REGISTRY, getRealmFirstLevel, isFirstLevelPretestEnabled } from "@/lib/realms/realm-registry";
import { highestRosterCurriculumYear, normalizeClassCurriculumYear } from "@/lib/class-curriculum-year";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
const migration = read("supabase/migrations/20260906120000_prepare_pattern_peaks_live_realm.sql");
const chanceReleaseMigration = read("supabase/migrations/20260910170000_release_chance_hollow_live_realm.sql");
const entryPretestMigration = read("supabase/migrations/20260909120000_enable_entry_level_pretests.sql");

assert.equal(REALM_REGISTRY.pattern.status, "live");
assert.equal(REALM_REGISTRY.pattern.isSelectable, true);
assert.equal(REALM_REGISTRY.pattern.totalWeeks, 8);
assert.equal(REALM_REGISTRY.pattern.lessonsPerWeek, 3);
assert.equal(getRealmFirstLevel("pattern"), "Year 3");
assert.deepEqual(REALM_REGISTRY.pattern.levelLabels, ["Year 3", "Year 4", "Year 5", "Year 6"]);
for (const mixedLabel of ["Year 3/4", "3/4", "Grade 3 & 4", "3-4"]) {
  assert.equal(normalizeClassCurriculumYear(mixedLabel), "Year 3", `${mixedLabel} must expose the Year 3 Algebra strand.`);
}
assert.equal(highestRosterCurriculumYear(null, ["Year 3", "Year 4"]), "Year 4", "Student school years must expose Algebra even when mixed-class metadata is blank.");
assert.equal(highestRosterCurriculumYear("Year 2/3", ["Year 2", "Year 3"]), "Year 3", "A mixed Year 2/3 class must expose Algebra for its Year 3 students.");

for (const year of ["Prep", "Year 1", "Year 2"]) {
  assert(!getGenresForYear(year).some((genre) => genre.id === "algebra"), `${year} must not expose Pattern Peaks.`);
}
for (const year of ["Year 3", "Year 4", "Year 5", "Year 6"]) {
  const algebra = getGenresForYear(year).find((genre) => genre.id === "algebra");
  assert.equal(algebra?.available, true, `${year} Algebra must be live.`);
  const plan = getCurriculumPlan(year, "algebra");
  assert.equal(plan.length, 8, `${year} must have eight Pattern Peaks weeks.`);
  assert(plan.every((week) => week.lessons.length === 3), `${year} must have three lessons per week.`);
  const posttest = getPosttestForYearLabel(year, "pattern");
  assert(posttest, `${year} must have a Pattern Peaks post-test.`);
  assert.equal(posttest.questions.length, 20, `${year} post-test must have 20 questions.`);
}
assert.equal(isFirstLevelPretestEnabled("pattern", "Year 3"), true);
assert.equal(getPretestForYearLabel("Year 3", "pattern").length, 20, "Year 3 must have a complete entry pre-test.");
for (const year of ["Year 4", "Year 5", "Year 6"]) {
  assert.equal(getPretestForYearLabel(year, "pattern").length, 20, `${year} pre-test must have 20 questions.`);
}

const sharedProgram = read("app/program/page.tsx");
assert(sharedProgram.includes("previewMode = teacherPreview || demoPreviewMode"));
assert(!sharedProgram.includes("previewMode = isPatternRealm ||"));
const entry = read("components/pattern-peaks/PatternPeaksEntry.tsx");
assert(entry.includes('restoreStudentStateFromServer(identity.studentId, "pattern")'));
assert(entry.includes('realmId: "pattern"'));
assert(!read("components/world/PatternPeaksMap.tsx").includes("only: true"));
const resultsPage = read("app/results/page.tsx");
assert(resultsPage.includes('realmId === "pattern" ? "pattern"'), "Assessment results must retain Pattern Peaks as the canonical realm.");
assert(resultsPage.includes('if (realmId === "pattern") return "/pattern-peaks"'), "Assessment results must return students to Pattern Peaks.");
// The parent-facing realm label moved to the palette in lib/parent-insights.ts,
// which ParentPortal renders. Assert the canonical label at its new home.
const parentInsights = read("lib/parent-insights.ts");
assert(
  /\n {2}pattern: \{[^}]*name: "Pattern Peaks"/.test(parentInsights),
  "The parent portal must label canonical Pattern Peaks progress.",
);
assert(
  read("lib/parent-curriculum.ts").includes("getCurriculumPlan(yearLabel, genreIdForRealm(realmId))")
    && read("data/programs/genres.ts").includes('if (realmId === "pattern") return "algebra";'),
  "The parent portal must resolve Pattern Peaks curriculum through Algebra.",
);
const schoolAnalytics = read("components/school/SchoolAnalyticsDashboard.tsx");
assert(schoolAnalytics.includes('pattern: "Pattern Peaks"'), "School analytics must label Pattern Peaks results.");
assert(read("app/api/school/[schoolId]/analytics/export/route.ts").includes('["algebra", "Algebra", "pattern"]'), "School exports must include Algebra (Pattern Peaks) results.");
assert(read("components/teacher/StrandStudentsPanel.tsx").includes("highestRosterCurriculumYear"), "Teacher strand tabs must account for every year represented in a mixed class.");
const towerChamber = read("components/world3d/TowerRealmChamber.tsx");
assert(!towerChamber.includes('activePortal?.realmId === "pattern" && preview ? "PREVIEW REALM"'), "The live Pattern Peaks portal must never retain its old preview label.");
const liveProgressionClient = read("lib/whole-maths-diagnostic-client.ts");
assert(liveProgressionClient.includes('| "pattern"') && liveProgressionClient.includes('| "algebra"'), "Teacher live progression types must accept Pattern Peaks Algebra rows.");
for (const route of [
  "app/pattern-peaks/lesson/[level]/[week]/[lesson]/page.tsx",
  "app/pattern-peaks/quiz/[level]/[week]/page.tsx",
]) {
  const source = read(route);
  assert(source.includes("CanonicalRealmActivityGate"), `${route} must use the canonical activity gate.`);
  assert(!source.includes("as LiveRealmId"), `${route} must not cast an unreleased realm into the live type.`);
  assert(!source.includes("getServerStarpathAccess"), `${route} must not be Demo-only.`);
}

for (const functionName of [
  "complete_realm_lesson",
  "complete_realm_quiz",
  "complete_realm_assessment",
  "teacher_change_starting_level",
  "teacher_change_starting_levels",
  "teacher_advance_student_week",
  "realm_week_is_playable",
]) {
  assert(migration.includes(`create or replace function public.${functionName}(`), `Release migration is missing ${functionName}.`);
}
assert(migration.includes("perform public.assert_student_access(p_student_id)"), "Student writes must enforce student access.");
assert(migration.includes("when p_realm_id = 'pattern' then 'pattern-peaks'"), "Pattern Peaks needs an isolated program key.");
assert(migration.includes("when p_realm_id = 'pattern' then '[1,2,3,4,5,6,7,8]'::jsonb"), "Pattern Peaks needs an explicit eight-week full pathway.");
assert(migration.includes("Pattern Peaks supports Year 3 to Year 6"), "Teacher placement must reject levels outside Years 3-6.");
assert(entryPretestMigration.includes("p_realm_id = 'pattern' and p_level = 'Year 3'"), "The database must enable the Year 3 entry pre-test.");
assert(entryPretestMigration.includes("create or replace function public.complete_realm_assessment("), "The assessment RPC must accept the newly enabled pre-test.");
assert(!entryPretestMigration.includes("Pattern Peaks Year 3 does not use a pre-test"), "The latest assessment RPC must not reject the Year 3 pre-test.");
assert(migration.includes("when p_realm_id in ('measurement', 'space', 'pattern') then 8"), "Canonical sequencing must recognise all eight Pattern Peaks weeks.");

const algebraDiagnostic = DIAGNOSTIC_STRANDS.find((strand) => strand.strand === "algebra");
const probabilityDiagnostic = DIAGNOSTIC_STRANDS.find((strand) => strand.strand === "probability");
assert.equal(algebraDiagnostic?.realmId, "pattern");
assert.equal(algebraDiagnostic?.available, true);
assert.equal(probabilityDiagnostic?.realmId, "chance");
assert.equal(probabilityDiagnostic?.available, true);
assert.equal(diagnosticAvailableWeight(), 139);
assert(migration.includes("when v_strand = 'algebra' then 'pattern'"));
assert(chanceReleaseMigration.includes("when v_strand = 'probability' then 'chance'"));

const collection = read("app/legends/pattern-peaks/page.tsx");
assert(collection.includes('readProgress("pattern")'));
assert(collection.includes("isUnlocked={visibleUnlockedIds.includes(legend.id)}"));
assert(!collection.includes("demoResolved && !demoPreview"), "Live students must be able to open their Patternox collection.");

// The rebuilt 3D stronghold is the live world; ?world=classic and the env switch keep the classic one.
const peaksWorldSwitch = read("components/world3d/PatternPeaksLevel3World.tsx");
assert(peaksWorldSwitch.includes("isRealmWorldsV2Enabled(searchParams)") && peaksWorldSwitch.includes("<SharedRealmWorld3D config={config} />"), "Pattern Peaks must offer the rebuilt world with the classic world as its fallback.");
assert(peaksWorldSwitch.includes('import("@/components/world3d/patternpeaks-v2/PatternPeaksAdventureWorld")'), "The rebuilt Pattern Peaks world must load on demand.");
const peaksWorld = read("components/world3d/patternpeaks-v2/PatternPeaksAdventureWorld.tsx");
assert(peaksWorld.includes("useRealmWorldLink(") && peaksWorld.includes("getPatternPeaksWorldState("), "The rebuilt world must read real progress through the shared realm link.");
assert(peaksWorld.includes("<RealmWeekPicker") && peaksWorld.includes("onPick={link.enterWeek}"), "District gates must open their real weeks.");
assert(peaksWorld.includes('<WorldHUD') && peaksWorld.includes('context="realm"') && peaksWorld.includes("onQuickStart={link.startNext}") && peaksWorld.includes("primaryLabel={nextStep.buttonLabel}"), "The rebuilt world must keep the shared realm HUD, driven by the realm's next step.");
assert(peaksWorld.includes("<RealmGuide") && peaksWorld.includes("<KeyboardWorldAction") && peaksWorld.includes("<WorldTouchControls"), "The rebuilt world must keep the guide, keyboard action and touch controls.");
assert(!/searchParams|useSearchParams|[?&](weeks|victory|stats|cam|at|look)=|OrbitControls|RenderStats|MOCKUP/i.test(peaksWorld), "No mockup controls or preview parameters may reach the live world.");
assert(!/final battle/i.test(peaksWorld), "The Fog guardian only waits: the live world must not promise a battle.");

console.log("Pattern Peaks release audit passed: Years 3-6 only, canonical progression, secure persistence, diagnostics, reporting and rewards are release-wired.");
