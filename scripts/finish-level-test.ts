// Finishing a level: at every level of every realm, doing what the week page shows opens the post-test.
import assert from "node:assert/strict";
import fs from "node:fs";
import type { StudentProgress } from "@/data/progress";
import { getAllLegends } from "@/data/legends";
import { resolveCanonicalNextActivity } from "@/lib/canonical-next-activity";
import {
  hasCompletedRequiredWeeks,
  isWeekCompleteForRealm,
  makeProgramProgressKey,
  type ProgramProgressStore,
  type WeekProgress,
} from "@/lib/program-progress";
import { getLastProgramWeek, getProgramWeeks } from "@/lib/program-weeks";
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
    levelsChecked += 1;
  }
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
