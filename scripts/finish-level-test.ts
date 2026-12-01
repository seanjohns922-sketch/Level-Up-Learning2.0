// Finishing a level: at every level of every realm, doing what the week page shows opens the post-test.
import assert from "node:assert/strict";
import fs from "node:fs";
import type { StudentProgress } from "@/data/progress";
import { getAllLegends } from "@/data/legends";
import { LEVEL7_LIVE } from "@/lib/level7-release";
import { nextLevelAfter } from "@/lib/next-level";
import { resolveCanonicalNextActivity } from "@/lib/canonical-next-activity";
import {
  getPlayableWeeks,
  hasCompletedRequiredWeeks,
  isLessonInReach,
  isOpenPracticePlan,
  isPosttestOpen,
  isWeekCompleteForRealm,
  makeProgramProgressKey,
  type ProgramProgressStore,
  type WeekProgress,
} from "@/lib/program-progress";
import { getLastProgramWeek, getProgramWeeks } from "@/lib/program-weeks";
import { resolveRealmEntryRoute } from "@/lib/realm-entry";
import { decideDiagnosticPlacement } from "@/lib/whole-maths-diagnostic";
import { expeditionAccessFromAssessments, EXPEDITION_REALMS } from "@/lib/world3d/expedition-access";
import { getLiveRealmDefinitions, type LiveRealmId } from "@/lib/realms/realm-registry";
import { SCHOOL_YEAR_LEVEL_OPTIONS } from "@/lib/studentLevelLabel";

const LESSONS_DONE: WeekProgress = { lessonsCompleted: [true, true, true], quizCompleted: false };
const WEEK_PASSED: WeekProgress = { lessonsCompleted: [true, true, true], quizCompleted: true, quizBestScore: 80 };

function progressFor(year: string, requiredWeeks: number[], assignedWeek: number): StudentProgress {
  return { year, scorePercent: 40, status: "ASSIGNED_PROGRAM", placementComplete: true, assignedWeek, requiredWeeks, optionalWeeks: [], unlockedLegends: [] };
}

/** Every given week finished. The final week has lessons but no quiz, as the week page shows it. */
function storeFor(realmId: LiveRealmId, year: string, weeks: readonly number[]): ProgramProgressStore {
  const lastWeek = getLastProgramWeek(realmId, year);
  return Object.fromEntries(weeks.map((week) => [makeProgramProgressKey(year, week, realmId), week === lastWeek ? LESSONS_DONE : WEEK_PASSED]));
}

let levelsChecked = 0;
for (const { realmId: realm, levelLabels } of getLiveRealmDefinitions()) {
  const realmId = realm as LiveRealmId;
  const firstLevel = SCHOOL_YEAR_LEVEL_OPTIONS.findIndex((level) => level === levelLabels[0]);
  assert(firstLevel >= 0, `${realmId}: first level`);
  for (const year of SCHOOL_YEAR_LEVEL_OPTIONS.slice(firstLevel)) {
    const label = `${realmId} ${year}`;
    const weeks = getProgramWeeks(realmId, year);
    const lastWeek = getLastProgramWeek(realmId, year);

    assert(isWeekCompleteForRealm(LESSONS_DONE, realmId, lastWeek, year), `${label}: lessons finish the final week`);
    assert(!isWeekCompleteForRealm({ ...LESSONS_DONE, lessonsCompleted: [true, true, false] }, realmId, lastWeek, year), `${label}: all three lessons are needed`);
    assert(!isWeekCompleteForRealm({ ...LESSONS_DONE, lessonsCompleted: [] }, realmId, lastWeek, year), `${label}: no lessons is not finished`);
    assert(!isWeekCompleteForRealm(LESSONS_DONE, realmId, lastWeek - 1, year), `${label}: earlier weeks still need their quiz`);
    assert(isWeekCompleteForRealm({ ...LESSONS_DONE, lessonsCompleted: [], quizCompleted: true, quizBestScore: 80 }, realmId, lastWeek, year), `${label}: a final-week quiz passed before this rule still counts`);

    for (const plan of [weeks, [2, lastWeek], [2, 3]]) {
      const store = storeFor(realmId, year, plan);
      assert(hasCompletedRequiredWeeks(store, year, plan, realmId), `${label}: plan ${plan} finishes`);
      const next = resolveCanonicalNextActivity({ realmId, progress: progressFor(year, plan, plan.at(-1)!), store });
      assert.equal(next.type, "posttest", `${label}: plan ${plan} leads to the post-test`);

      const beforeLast = storeFor(realmId, year, plan.slice(0, -1));
      assert(!hasCompletedRequiredWeeks(beforeLast, year, plan, realmId), `${label}: plan ${plan} waits for its last week`);
    }

    // An earlier quiz still to pass is what's next, never a final-week quiz that doesn't exist.
    const missedQuiz = { ...storeFor(realmId, year, weeks), [makeProgramProgressKey(year, 2, realmId)]: LESSONS_DONE };
    const next = resolveCanonicalNextActivity({ realmId, progress: progressFor(year, weeks, lastWeek), store: missedQuiz });
    assert.deepEqual([next.type, next.week], ["quiz", 2], `${label}: goes back to the missed quiz`);

    // A skipped week counts as finished: the next one needed is open, and skipping the last one opens the post-test.
    const skipped = { ...progressFor(year, [2, 4], 4), teacherAdvancedWeeks: [2] };
    const afterSkip = resolveCanonicalNextActivity({ realmId, progress: skipped, store: {} });
    assert.deepEqual([afterSkip.type, afterSkip.week, afterSkip.lessonNumber], ["lesson", 4, 1], `${label}: a skip leads to the next week needed`);
    assert.deepEqual(getPlayableWeeks({}, year, [2, 4], [], realmId, [2], 4), [2, 4], `${label}: only the plan's weeks are open after a skip`);
    assert(!isPosttestOpen({}, skipped, realmId), `${label}: a skip doesn't finish the plan`);
    assert(isPosttestOpen({}, { ...skipped, teacherAdvancedWeeks: [2, 4] }, realmId), `${label}: every week finished or skipped`);

    // After a failed post-test, everything is open, including the retry. Continue suggests lessons, then the retry.
    const failed = { ...progressFor(year, [], 2), optionalWeeks: [...weeks] };
    const passedWeeks = storeFor(realmId, year, [2, 3]);
    assert(isOpenPracticePlan(failed.requiredWeeks, failed.optionalWeeks, realmId, year), `${label}: open practice`);
    assert.deepEqual(getPlayableWeeks({}, year, [], weeks, realmId, [], 2), weeks, `${label}: every week is open`);
    assert(isPosttestOpen({}, failed, realmId), `${label}: the retry needs no lessons or quizzes`);
    assert.equal(resolveCanonicalNextActivity({ realmId, progress: failed, store: passedWeeks }).type, "posttest", `${label}: no repeated quiz`);
    const suggested = { ...failed, lastPostTestProfile: { recommendedWeeks: [2, 4] } as StudentProgress["lastPostTestProfile"] };
    const practice = resolveCanonicalNextActivity({ realmId, progress: suggested, store: passedWeeks });
    assert.deepEqual([practice.type, practice.week], ["lesson", 4], `${label}: suggests a week they haven't done`);
    assert.equal(resolveCanonicalNextActivity({ realmId, progress: suggested, store: storeFor(realmId, year, [2, 4]) }).type, "posttest", `${label}: then the retry`);

    // Anyone who hasn't sat it still has to finish their plan.
    for (const progress of [progressFor(year, [...weeks], 1), progressFor(year, [], 1)]) {
      assert(!isPosttestOpen({}, progress, realmId), `${label}: a first post-test isn't open early`);
      assert(!isOpenPracticePlan(progress.requiredWeeks, progress.optionalWeeks, realmId, year), `${label}: not open practice`);
    }
    levelsChecked += 1;
  }
}

const noLessons: WeekProgress = { lessonsCompleted: [false, false, false], quizCompleted: false };
assert.deepEqual([1, 2, 3].map((lesson) => isLessonInReach(noLessons, lesson, false)), [true, false, false], "lessons usually go in order");
assert.deepEqual([1, 2, 3].map((lesson) => isLessonInReach(noLessons, lesson, true)), [true, true, true], "open practice has no order");

// 85% leads from every level to the next, up to Level 8.
assert(LEVEL7_LIVE, "run this with NEXT_PUBLIC_LEVEL7_LIVE=true, as the live site is");
SCHOOL_YEAR_LEVEL_OPTIONS.forEach((level, index) => {
  assert.equal(nextLevelAfter(level), SCHOOL_YEAR_LEVEL_OPTIONS[index + 1] ?? null, `${level}: next level`);
});
assert.equal(nextLevelAfter("Year 9"), null);

// A pre-test pass leads to the next level's pre-test, and a post-test pass to the level itself.
for (const realmId of EXPEDITION_REALMS) {
  for (const level of ["Year 7", "Year 8"]) {
    const enter = (placementComplete: boolean) => resolveRealmEntryRoute({
      realmId, introSeen: true, fallbackYear: level, progress: { ...progressFor(level, [], 1), placementComplete },
    });
    assert.equal(enter(false), `/pretest?year=${encodeURIComponent(level)}&realm_id=${realmId}`, `${realmId} ${level}: pre-test`);
    assert.match(enter(true), /^\/world\/expedition/, `${realmId} ${level}: straight in`);
    const access = expeditionAccessFromAssessments("kid", [], [{ student_id: "kid", realm_id: realmId, working_level: level, is_current: true }]);
    assert((level === "Year 7" ? access.level7 : access.level8).includes(realmId), `${realmId} ${level}: open to the student`);
  }
}

// A diagnostic at 85% goes on to the next level's test, up to Level 8. 84% stops there.
for (const level of [6, 7, 8]) {
  const decide = (percent: number) => decideDiagnosticPlacement(`Year ${level}`, [
    { level: `Year ${level}`, score: percent, total: 100, percent, curriculumCodes: [], questionIds: [] },
  ], 1, 8);
  assert.equal(decide(85).shouldProbeNext, level < 8, `diagnostic Level ${level}: 85%`);
  assert.equal(decide(84).shouldProbeNext, false, `diagnostic Level ${level}: 84%`);
}

// A passed post-test's RELIQ shows in every realm's collection, which students can open.
const overview = fs.readFileSync("app/legends/page.tsx", "utf8");
for (const { realmId, slug, name } of getLiveRealmDefinitions()) {
  assert(getAllLegends().some((legend) => legend.realmId === slug), `${name}: has RELIQS`);
  assert.match(overview, new RegExp(`readProgress\\("${realmId}"\\)`), `${name}: counted from the student's progress`);
  const route = slug === "number-nexus" ? "number" : slug;
  const vault = fs.readFileSync(`app/legends/${route}/page.tsx`, "utf8");
  assert.match(vault, new RegExp(`readProgress\\("${realmId}"\\)`), `${name}: vault reads the student's progress`);
  assert.doesNotMatch(vault, /router\.replace\("\/legends"\)/, `${name}: vault opens for students`);
  assert.match(overview, new RegExp(`route: "/legends/${route}"`), `${name}: vault is linked`);
  assert.match(overview, new RegExp(`status: "open",\\s+route: "/legends/${route}"`), `${name}: vault is open`);
}

console.log(`Finishing a level passed for ${levelsChecked} realm levels, and all six RELIQ vaults are open.`);
