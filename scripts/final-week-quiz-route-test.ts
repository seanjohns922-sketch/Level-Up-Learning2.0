// X1 (approved 29 Dec 2026): the final week of every level ends with the post-test, so no
// final-week weekly quiz route may build a quiz. A typed link or an old route goes to the post-test.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildPostTestRoute, finalWeekQuizRedirect } from "@/lib/assessment-routes";
import { getLastProgramWeek } from "@/lib/program-weeks";
import { getProgramForYear } from "@/data/programs/index";
import { getCurriculumPlan } from "@/data/programs/genres";
import { writeSessionQuizModule } from "@/scripts/content-guards/session-quiz-module";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
const YEARS = ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"] as const;
// Which levels each realm runs from Ground to Level 6; Levels 7 and 8 run every realm.
const REALM_YEARS: Record<string, readonly string[]> = {
  number: YEARS,
  measurement: YEARS,
  space: YEARS,
  statistics: YEARS.filter((year) => year !== "Prep"),
  chance: ["Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"],
  pattern: ["Year 3", "Year 4", "Year 5", "Year 6", "Year 7", "Year 8"],
};

// 1. The shared redirect: the final week goes to that level's post-test, every other week opens its quiz.
let levels = 0;
for (const [realmId, years] of Object.entries(REALM_YEARS)) {
  for (const year of years) {
    const last = getLastProgramWeek(realmId, year);
    const postTest = buildPostTestRoute({ year, realmId });
    assert.equal(finalWeekQuizRedirect({ year, realmId, week: last }), postTest, `${realmId} ${year} Week ${last} quiz does not go to the post-test.`);
    assert.equal(finalWeekQuizRedirect({ year, realmId, week: String(last) }), postTest, `${realmId} ${year} typed Week ${last} does not go to the post-test.`);
    assert.equal(finalWeekQuizRedirect({ year, realmId, week: last - 1 }), null, `${realmId} ${year} Week ${last - 1} quiz is redirected.`);
    assert.equal(finalWeekQuizRedirect({ year, realmId, week: 1 }), null, `${realmId} ${year} Week 1 quiz is redirected.`);
    assert.match(postTest, new RegExp(`^/posttest\\?year=${encodeURIComponent(year)}${realmId === "number" ? "$" : `&realm_id=${realmId}$`}`));
    levels += 1;
  }
}
assert.equal(buildPostTestRoute({ year: "Year 5", realmId: "measurement", teacherPreview: true }), "/posttest?year=Year%205&realm_id=measurement&teacher_preview=1");

// 2. The real /session dispatch (Number Nexus and Measurelands, Ground to Level 7) builds no final-week quiz.
const session = await import(pathToFileURL(writeSessionQuizModule(root, path.join(fs.mkdtempSync(path.join(os.tmpdir(), "final-week-")), "session-quiz.mjs"))).href);
let sessionWeeks = 0;
for (const year of YEARS.filter((item) => item !== "Year 8")) {
  for (const isMeasurementRealm of [false, true]) {
    const realmId = isMeasurementRealm ? "measurement" : "number";
    const last = getLastProgramWeek(realmId, year);
    for (const week of [last, last + 1]) {
      const built = session.buildQuizQuestionsFor({ year, week: String(week), isMeasurementRealm, quizWeekPlan: undefined });
      assert.deepEqual(built, [], `/session builds a ${realmId} ${year} Week ${week} weekly quiz.`);
      sessionWeeks += 1;
    }
    if (year === "Year 7") continue; // Level 7 builds its quizzes from its own banks; the final week is what matters here.
    const plan = isMeasurementRealm ? getCurriculumPlan(year, "measurement") : getProgramForYear(year);
    const first = session.buildQuizQuestionsFor({ year, week: "1", isMeasurementRealm, quizWeekPlan: plan.find((item: { week: number }) => item.week === 1) });
    assert.ok(Array.isArray(first) && first.length === 15, `/session no longer builds the ${realmId} ${year} Week 1 quiz.`);
  }
}

// 3. Every quiz route checks the final week before it builds anything.
const sessionSource = read("app/session/page.tsx");
assert.match(sessionSource, /const buildQuizQuestions = useCallback\(\(\) => \{\s*\/\/[^\n]*\n\s*if \(isFinalProgramWeek\(isMeasurementRealm \? "measurement" : "number", year, week\)\) return \[\];/, "/session does not stop final-week quizzes first.");
assert.match(sessionSource, /router\.replace\(isFinalQuizWeek\s*\? buildPostTestRoute\(/, "/session does not send a final-week quiz link to the post-test.");
assert.doesNotMatch(sessionSource, /Post-test unlocked!/, "/session still has a final-week quiz finish screen.");
for (const route of ["statistica", "chance-hollow", "pattern-peaks", "starpath"]) {
  const source = read(`app/${route}/quiz/[level]/[week]/page.tsx`);
  const check = source.indexOf("finalWeekQuizRedirect(");
  assert.ok(check > 0 && check < source.indexOf("notFound();"), `${route} quiz route does not send the final week to the post-test.`);
  assert.match(source, /if \(postTest\) redirect\(postTest\);/, `${route} quiz route does not redirect the final week.`);
}
for (const route of ["app/level7/quiz/page.tsx", "app/level8/quiz/page.tsx"]) {
  assert.match(read(route), /posttest/, `${route} no longer sends the final week to the post-test.`);
}
assert.match(read("components/demo/DemoReviewPanel.tsx"), /: week < maxWeek;/, "Demo review still offers a final-week Number or Measurelands quiz.");

console.log(`Final-week quiz routes passed: ${levels} realm levels send the final week to the post-test; /session builds no quiz for ${sessionWeeks} final or later weeks.`);
