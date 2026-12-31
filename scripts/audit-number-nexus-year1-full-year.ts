import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { YEAR1_WEEKLY_QUIZZES } from "../app/config/lesson-config";
import { generateWeek1Task, resetWeek1TaskSessionState } from "../data/activities/year1/week1";
import { generateWeek2Task, resetWeek2TaskSessionState } from "../data/activities/year1/week2";
import { generateWeek3Task, resetWeek3TaskSessionState } from "../data/activities/year1/week3";
import { generateWeek4Task, resetWeek4TaskSessionState } from "../data/activities/year1/week4";
import { generateWeek5Task } from "../data/activities/year1/week5";
import { generateWeek6Task } from "../data/activities/year1/week6";
import { generateWeek7Task } from "../data/activities/year1/week7";
import { generateWeek8Task } from "../data/activities/year1/week8";
import { generateWeek9Task } from "../data/activities/year1/week9";
import { generateWeek10Task } from "../data/activities/year1/week10";
import { generateWeek11Task, resetWeek11TaskSessionState } from "../data/activities/year1/week11";
import { generateWeek12Task } from "../data/activities/year1/week12";
import type { Difficulty, PracticeTask } from "../data/activities/year1/practice-task";
import { getPosttestForYearLabel, getPretestForYearLabel } from "../data/assessments/api";
import { NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS } from "../data/assessments/numberNexusAssessmentBlueprint";
import { buildYear1NumberNexusWeeklyQuiz } from "../data/quizzes/year1NumberNexus";
import { buildYear1Week11PatternQuizItems } from "../data/quizzes/year1Week11Patterns";
import { YEAR1_PROGRAM } from "../data/programs/year1";
import { numberWord, tensAndOnes } from "../data/activities/year1/number-words";
import { ASSESSMENT_THRESHOLDS } from "../lib/assessment-rules";
import { isPracticeTaskSafe } from "../lib/task-safety";
import { ladderStones, lineJumpPlan, skipJumpPlan } from "../lib/level1-hands-on";
import { pairUnits, possiblePairs } from "../lib/ground-hands-on";

type Generator = (lessonId: string, difficulty: Difficulty) => PracticeTask;

const generators: Array<{ generate: Generator; reset?: () => void }> = [
  { generate: generateWeek1Task, reset: resetWeek1TaskSessionState },
  { generate: generateWeek2Task, reset: resetWeek2TaskSessionState },
  { generate: generateWeek3Task, reset: resetWeek3TaskSessionState },
  { generate: ((lessonId, difficulty) => generateWeek4Task(lessonId, undefined, difficulty)), reset: resetWeek4TaskSessionState },
  { generate: (lessonId, difficulty) => generateWeek5Task(lessonId, undefined, difficulty) },
  { generate: (lessonId, difficulty) => generateWeek6Task(lessonId, undefined, difficulty) },
  { generate: (lessonId, difficulty) => generateWeek7Task(lessonId, undefined, difficulty) },
  { generate: generateWeek8Task },
  { generate: generateWeek9Task },
  { generate: generateWeek10Task },
  { generate: generateWeek11Task, reset: resetWeek11TaskSessionState },
  { generate: generateWeek12Task },
];

const expectedWeekCodes: Record<number, readonly string[]> = {
  1: ["AC9M1N01"],
  2: ["AC9M1N01"],
  3: ["AC9M1N02"],
  4: ["AC9M1N03", "AC9M1A01"],
  5: ["AC9M1N04"],
  6: ["AC9M1N04"],
  7: ["AC9M1N04", "AC9M1N05"],
  8: ["AC9M1N05"],
  9: ["AC9M1N06"],
  10: ["AC9M1N03", "AC9M1N06", "AC9M1A01"],
  11: ["AC9M1A02"],
  12: ["ALL"],
};

const allowedCodes = new Set([
  "AC9M1N01", "AC9M1N02", "AC9M1N03", "AC9M1N04",
  "AC9M1N05", "AC9M1N06", "AC9M1A01", "AC9M1A02", "ALL",
]);
let lessonSamples = 0;
let curriculumChecks = 0;
let quizChecks = 0;

assert.equal(YEAR1_PROGRAM.length, 12, "Level 1 must contain exactly 12 weeks.");
for (const week of YEAR1_PROGRAM) {
  assert.deepEqual([...week.curriculum].sort(), [...expectedWeekCodes[week.week]!].sort(), `Week ${week.week} curriculum metadata is incorrect.`);
  assert.equal(week.lessons.length, 3, `Week ${week.week} must contain three lessons.`);
  assert(week.curriculum.every((code) => allowedCodes.has(code)), `Week ${week.week} contains a descriptor outside Level 1 Number and Algebra.`);
  for (const lesson of week.lessons) {
    assert(lesson.curriculum.length > 0, `Week ${week.week} Lesson ${lesson.lesson} has no curriculum metadata.`);
    assert(lesson.curriculum.every((code) => allowedCodes.has(code)), `Week ${week.week} Lesson ${lesson.lesson} has out-of-realm metadata.`);
    if (!week.curriculum.includes("ALL")) {
      assert(lesson.curriculum.every((code) => week.curriculum.includes(code)), `Week ${week.week} Lesson ${lesson.lesson} is outside its week curriculum.`);
    }
    // The focus is shown and read to six-year-olds as "I am learning to ...".
    assert(lesson.focus.split(" ").length <= 12 && !/\b(rather than|preserving|construct|stated|partial)\b/i.test(lesson.focus), `Week ${week.week} Lesson ${lesson.lesson} focus is not child-friendly: "${lesson.focus}"`);
    // Titles are read to children as "I am learning to ..."; a title must not stop mid-phrase.
    assert(!/\b(to|of|with|and|real-life)$/i.test(lesson.title.trim()), `Week ${week.week} Lesson ${lesson.lesson} title stops mid-phrase: "${lesson.title}"`);
    curriculumChecks += 1;
  }
}

// Hands-on interactions reached per lesson, so a pattern cannot quietly drop out of the lessons it
// was approved for, and each one still models its question truthfully.
const handsOn = new Map<string, Set<string>>();
const reach = (pattern: string, lesson: string) => handsOn.set(pattern, (handsOn.get(pattern) ?? new Set()).add(lesson));
function checkHandsOn(task: PracticeTask, lesson: string) {
  const label = `Week ${lesson.replace(".", " Lesson ")} ${task.kind}`;
  switch (task.kind) {
    case "splitStepper":
      reach("split", lesson);
      assert(task.target >= 10 && task.target <= 99, `${label} cannot be built from tens and ones: ${task.target}.`);
      break;
    case "placeValueDice": reach("mab", lesson); break;
    case "groupingEstimate":
      reach("bundle", lesson);
      assert(task.answer === String(task.tensGroups * 10 + task.ones), `${label} bundles into a different number than it asks.`);
      // Up to 120 (AC9M1N03) without dragging more than 69 counters: the hard band (70 to 120) starts
      // with ready-made tens, so only 10 to 29 loose counters are bundled.
      assert(task.tensGroups * 10 + task.ones <= 120, `${label} goes past 120.`);
      assert(task.tensGroups * 10 + task.ones - (task.readyTens ?? 0) * 10 <= 69, `${label} has too many loose counters to bundle by hand.`);
      if (task.difficulty === "hard") assert(task.tensGroups * 10 + task.ones >= 70 && task.tensGroups * 10 + task.ones - (task.readyTens ?? 0) * 10 <= 29, `${label} hard band is not 70 to 120 with ready-made tens.`);
      break;
    case "fillTheJar": case "countCircle":
      reach("bundle", lesson);
      assert((task.config?.maxTarget ?? 50) <= 50, `${label} goes past 50.`);
      if (task.kind === "countCircle") assert((task.config?.minTarget ?? 5) <= (task.config?.totalDots ?? 36), `${label} asks for more counters than it has.`);
      break;
    case "mcq": {
      const jump = skipJumpPlan(task);
      if (lesson === "4.2") assert(jump, `${label} "${task.prompt}" is no longer answered by jumping.`);
      if (!jump) break;
      reach("jump", lesson);
      assert(jump.answer === Number(task.answer) && jump.answer > jump.start && jump.answer <= jump.hi && jump.start >= jump.lo, `${label} jump line cannot land on ${task.answer}: "${task.prompt}".`);
      assert((jump.answer - jump.lo) % jump.tick === 0, `${label} has no mark at ${task.answer}.`);
      break;
    }
    case "numberLadder": {
      reach("jump", lesson);
      const stones = ladderStones(task);
      assert(stones.includes(task.start) && stones.includes(task.target), `${label} ladder misses ${task.start} or ${task.target}.`);
      break;
    }
    case "numberLineJump": {
      reach("jump", lesson);
      const line = lineJumpPlan(task);
      assert(task.start >= line.lo && task.target <= line.hi && task.target >= line.lo && (task.target - task.start) % line.step === 0 && (task.start - line.lo) % line.tick === 0 && line.step % line.tick === 0, `${label} cannot reach ${task.target} from ${task.start} in jumps of ${line.step}.`);
      break;
    }
    case "chartFill": case "numberLineTap": reach("chart", lesson); break;
    case "buildStory": case "twoMats": {
      reach("act", lesson);
      const [start, change] = task.kind === "buildStory" ? [task.start, task.change] : [task.a, task.b];
      assert.equal(task.answer, task.mode === "add" ? start + change : start - change, `${label} acts out a different story than it asks.`);
      break;
    }
    case "subtractTakeAway": case "subtractMoveToTaken":
      reach("act", lesson);
      assert(task.remove > 0 && task.remove < task.total, `${label} takes away ${task.remove} of ${task.total}.`);
      break;
    case "arrayBuilder":
      reach("array", lesson);
      assert(task.rows * task.cols <= 20 && task.answer === String(task.rows * task.cols), `${label} builds a different total than it asks.`);
      break;
    case "groupCountVisual":
      reach("touchGroups", lesson);
      assert(task.answer === String(task.groups * task.perGroup), `${label} counts on to a different total than it asks.`);
      break;
    case "addDots": reach("tenFrame", lesson); assert(task.a + task.b <= 20, `${label} needs more than two ten-frames.`); break;
    case "ppw": if (task.mode === "build") { reach("tenFrame", lesson); assert(task.whole <= 20, `${label} needs more than two ten-frames.`); } break;
    case "barModel":
      reach("barBuild", lesson);
      assert(task.answer === task.total - task.part && task.total <= 20, `${label} builds a different missing part than it asks.`);
      break;
    case "compareBars": {
      reach("pair", lesson);
      const [a, b] = [pairUnits(task.a, task.b), pairUnits(task.b, task.a)];
      assert.equal(a.length + b.length - 2 * possiblePairs(a, b), task.answer, `${label} leaves a different number unpaired than it asks.`);
      break;
    }
    case "order3": reach("podium", lesson); assert(task.numbers.length >= 3 && task.numbers.length <= 4 && new Set(task.numbers).size === task.numbers.length, `${label} has ${task.numbers.length} numbers for the podium.`); break;
    case "countObjects": reach("touch", lesson); break;
    case "moneyHowMuchMore": case "moneyChangeUp": {
      reach("countUp", lesson);
      const [from, to] = task.kind === "moneyHowMuchMore" ? [task.have, task.cost] : [task.cost, task.paid];
      assert(to > from && task.answer === to - from, `${label} counts up from $${from} to $${to} but asks for $${task.answer}.`);
      break;
    }
  }
}

for (let week = 1; week <= 12; week += 1) {
  const entry = generators[week - 1]!;
  entry.reset?.();
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const kinds = new Set<string>();
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      for (let sample = 0; sample < 20; sample += 1) {
        const task = entry.generate(`y1-w${week}-l${lesson}`, difficulty);
        assert(task && typeof task.kind === "string" && task.kind.length > 0, `Week ${week} Lesson ${lesson} produced an invalid task.`);
        assert(isPracticeTaskSafe(task), `Week ${week} Lesson ${lesson} produced a task rejected by the production safety gate: ${task.kind}.`);
        kinds.add(task.kind);
        checkHandsOn(task, `${week}.${lesson}`);
        lessonSamples += 1;
      }
    }
    assert(kinds.size > 0, `Week ${week} Lesson ${lesson} produced no task variety.`);
  }
}

const expectedHandsOn: Record<string, string[]> = {
  split: ["3.2"], mab: ["3.2"], bundle: ["1.2", "4.3"], jump: ["1.3", "2.3", "4.2"], chart: ["2.3"], act: ["6.1", "6.2", "8.1"],
  array: ["10.2"], touchGroups: ["4.2", "4.3"], tenFrame: ["5.1", "5.2"], barBuild: ["8.2"], pair: ["8.2"], podium: ["1.3", "2.2"], touch: ["1.2"], countUp: ["8.3"],
};
for (const [pattern, lessons] of Object.entries(expectedHandsOn)) {
  for (const lesson of lessons) assert(handsOn.get(pattern)?.has(lesson), `Week ${lesson.replace(".", " Lesson ")} lost its ${pattern} interaction.`);
}

// Content checks from the December 2026 Level 1 audit: questions a child could
// answer without the skill, or that only work because the number line clamps.
assert.equal(numberWord(27), "twenty-seven");
assert.equal(numberWord(40), "forty");
assert.equal(numberWord(105), "one hundred and five");
assert.equal(numberWord(120), "one hundred and twenty");
assert.equal(tensAndOnes(8, 1), "8 tens and 1 one");
assert.equal(tensAndOnes(1, 4), "1 ten and 4 ones");
const US_TERMS = /\b(cookies?|candy|color|center|favorite|math)\b/i;
resetWeek1TaskSessionState();
resetWeek2TaskSessionState();
for (let sample = 0; sample < 400; sample += 1) {
  for (const difficulty of ["easy", "medium", "hard"] as const) {
    for (const lessonId of ["y1-w1-l1", "y1-w2-l1"]) {
      const task = (lessonId === "y1-w1-l1" ? generateWeek1Task : generateWeek2Task)(lessonId, difficulty);
      if (task.kind === "matchPairs") assert.equal(task.config?.mode, "number-word", `${lessonId} matches a numeral to the same numeral instead of to its name.`);
    }
    const compare = generateWeek2Task("y1-w2-l2", difficulty);
    if (compare.kind === "mcq" && /comes (before|after)/.test(compare.prompt)) {
      const target = Number(/(\d+)\?$/.exec(compare.prompt)?.[1]);
      const answer = Number(compare.answer);
      assert.equal(new Set(compare.options).size, compare.options.length, `Duplicate options: ${compare.prompt}`);
      assert(compare.options.includes(String(target)), `"${compare.prompt}" must offer the number itself as a near miss.`);
      assert(compare.options.every((option) => Math.abs(Number(option) - answer) <= 10), `"${compare.prompt}" offers a far-off giveaway option: ${compare.options.join(", ")}`);
    }
    const line = generateWeek2Task("y1-w2-l3", difficulty);
    if (line.kind === "numberLineJump") {
      const step = Math.abs(line.steps?.[0] ?? 1);
      assert(line.target >= line.min && line.target <= line.max && (line.target - line.start) % step === 0 && line.target !== line.start, `Number-line jump from ${line.start} to ${line.target} in ${step}s is not a whole number of jumps.`);
    }
  }
  for (let lesson = 1; lesson <= 3; lesson += 1) {
    const story = generateWeek10Task(`y1-w10-l${lesson}`, "medium");
    assert(!US_TERMS.test(JSON.stringify(story)), `Week 10 Lesson ${lesson} uses a US term: ${JSON.stringify(story).match(US_TERMS)?.[0]}`);
  }
}

const quizIds = new Set<string>();
for (let week = 1; week <= 12; week += 1) {
  const quiz = week === 11 ? buildYear1Week11PatternQuizItems() : buildYear1NumberNexusWeeklyQuiz(week);
  const config = YEAR1_WEEKLY_QUIZZES.find((item) => item.week === week);
  assert(config, `Week ${week} quiz config is missing.`);
  assert.equal(config.totalQuestions, 15, `Week ${week} must configure 15 questions.`);
  assert.equal(config.questionsPerLesson, 5, `Week ${week} must configure five questions per lesson.`);
  assert.equal(config.passPercent, 80, `Week ${week} pass threshold must remain 80%.`);
  assert.equal(quiz.length, 15, `Week ${week} did not build 15 questions.`);
  for (const lesson of [1, 2, 3] as const) {
    assert.equal(quiz.filter((item) => item.lessonTag === lesson).length, 5, `Week ${week} Lesson ${lesson} did not contribute five questions.`);
  }
  for (const item of quiz) {
    assert(!quizIds.has(item.id), `Duplicate Level 1 quiz ID: ${item.id}`);
    quizIds.add(item.id);
    assert(item.prompt.trim().length > 0, `${item.id} has no prompt.`);
    assert(!/\b1 (tens|ones)\b/.test(JSON.stringify(item)), `${item.id} says "1 tens" or "1 ones".`);
    quizChecks += 1;
  }

  const lessonItems = (lesson: 1 | 2 | 3) => quiz.filter((item) => item.lessonTag === lesson);
  const visualType = (item: (typeof quiz)[number]) => (item as { visual?: { type?: string } }).visual?.type;
  const itemKind = (item: (typeof quiz)[number]) => (item as { kind?: string }).kind;
  if (week === 1) {
    assert.equal(lessonItems(3).filter((item) => itemKind(item) === "typed").length, 2, "Week 1 Lesson 3 must assess independently writing numerals as well as ordering them.");
  }
  if (week === 2) {
    assert.equal(lessonItems(3).filter((item) => visualType(item) === "number_line").length, 3, "Week 2 Lesson 3 must include three number-line questions.");
    assert.equal(lessonItems(3).filter((item) => visualType(item) === "number_chart").length, 2, "Week 2 Lesson 3 must include two number-chart questions.");
  }
  if (week === 3) {
    assert(lessonItems(1).every((item) => visualType(item) === "place_value"), "Week 3 Lesson 1 must assess base-ten materials visually.");
    assert(lessonItems(3).every((item) => visualType(item) === "place_value"), "Week 3 Lesson 3 must assess base-ten construction visually.");
    // Flexible partitions: the known part is not the tens of the number (34 = 20 + __).
    const flexible = lessonItems(2).filter((item) => {
      const match = /^(\d+) = (\d+) \+ __/.exec(item.prompt);
      return match && Number(match[2]) !== Math.floor(Number(match[1]) / 10) * 10;
    });
    assert.equal(flexible.length, 2, "Week 3 Lesson 2 must include two flexible partition questions.");
  }
  if (week === 5) {
    assert(lessonItems(1).every((item) => visualType(item) === "collection_change"), "Week 5 Lesson 1 must model joining collections.");
    assert(lessonItems(2).every((item) => visualType(item) === "part_whole"), "Week 5 Lesson 2 must use part-whole models.");
  }
  if (week === 6) {
    assert(lessonItems(1).every((item) => visualType(item) === "collection_change"), "Week 6 Lesson 1 must model removing from a collection.");
    assert(lessonItems(2).every((item) => visualType(item) === "part_whole"), "Week 6 Lesson 2 must use part-whole models.");
  }
  if (week === 7) {
    // Money for both prices adds up to the total, so the quiz shows no money: the child adds the prices.
    assert(lessonItems(3).every((item) => visualType(item) === undefined && /costs \$\d+ and .* costs \$\d+/.test(item.prompt)), "Week 7 Lesson 3 must ask for a total from two prices with no money picture.");
  }
  if (week === 8) {
    assert(lessonItems(1).every((item) => visualType(item) === "collection_change"), "Week 8 Lesson 1 must assess additive situation models.");
    assert(lessonItems(2).every((item) => visualType(item) === "part_whole"), "Week 8 Lesson 2 must assess part-whole diagrams.");
    assert(lessonItems(3).every((item) => visualType(item) === "money"), "Week 8 Lesson 3 must retain the taught money representation.");
  }
  if (week === 9) {
    assert([...lessonItems(1), ...lessonItems(2)].every((item) => visualType(item) === "rows"), "Week 9 Lessons 1-2 must assess sharing with visible equal-group models.");
    // Lesson 3 "Model sharing using materials" (L1-2): the counters arrive unshared and the child shares them.
    assert(lessonItems(3).every((item) => visualType(item) === "dots" && /^Share \d+ counters equally onto \d+ plates/.test(item.prompt)), "Week 9 Lesson 3 must assess sharing a collection of counters.");
  }
  if (week === 10) {
    assert(quiz.every((item) => visualType(item) === "rows"), "Week 10 must assess grouping with visible equal-group models.");
  }
  if (week === 11) {
    assert(quiz.every((item) => "sequence" in item && Array.isArray(item.sequence) && item.sequence.length >= 2), "Week 11 must assess patterns with visible repeating sequences.");
  }
}

const blueprint = NUMBER_NEXUS_ASSESSMENT_BLUEPRINTS.find((item) => item.level === 1);
const pretest = getPretestForYearLabel("Year 1", "number");
const posttest = getPosttestForYearLabel("Year 1", "number")?.questions ?? [];
assert(blueprint?.descriptors.every((item) => item.curriculumMapping.implementationStatus === "aligned"), "Level 1 assessment blueprint is not aligned.");
assert.equal(pretest.length, 20, "Level 1 production Pre-Test must contain 20 questions.");
assert.equal(posttest.length, 20, "Level 1 production Post-Test must contain 20 questions.");
assert([...pretest, ...posttest].every((item) => item.strand === "Number and Algebra"), "A Level 1 assessment contains out-of-realm content.");
assert.equal(ASSESSMENT_THRESHOLDS.posttestPassPercent, 85, "Level 1 Post-Test threshold changed from 85%.");

const presentationFiles = [
  "components/PracticeRunner.tsx",
  "components/MatchThePair.tsx",
  "components/CountObjects.tsx",
  "components/FillTheJar.tsx",
  "components/CountAndCircle.tsx",
  "components/TypeTheNumber.tsx",
  "components/NumberLadder.tsx",
  "components/NumberLineTap.tsx",
  "components/NumberLineJump.tsx",
  "components/NumberChartFill.tsx",
  ...fs.readdirSync(path.join(process.cwd(), "components/level1/hands-on")).map((file) => `components/level1/hands-on/${file}`),
  ...fs.readdirSync(path.join(process.cwd(), "components/placevalue")).filter((file) => file.endsWith(".tsx")).map((file) => `components/placevalue/${file}`),
  ...Array.from({ length: 9 }, (_, index) => index + 4).flatMap((week) =>
    fs.readdirSync(path.join(process.cwd(), `components/week${week}`)).filter((file) => file.endsWith(".tsx")).map((file) => `components/week${week}/${file}`)
  ),
];
const presentationSource = presentationFiles.map((file) => fs.readFileSync(path.join(process.cwd(), file), "utf8")).join("\n");
assert(!/rounded-\[(?:12|14|16|18|20|22|24|28)px\]|rounded-2xl|rounded-3xl/.test(presentationSource), "A live Level 1 activity uses legacy oversized corner radii.");
// The runner has an approved gradient CTA; activity surfaces stay solid.
const activityPresentationSource = presentationFiles.filter(file => file !== "components/PracticeRunner.tsx").map(file => fs.readFileSync(path.join(process.cwd(), file), "utf8")).join("\n");
// Place-value labels come from tensAndOnes(), so "1 ten and 1 one" is never "1 tens, 1 ones".
assert(!/\}\s*tens\b|\}\s*ones\b/.test(fs.readdirSync(path.join(process.cwd(), "components/placevalue")).map((file) => fs.readFileSync(path.join(process.cwd(), "components/placevalue", file), "utf8")).join("\n")), "A Level 1 place-value card hand-builds a tens/ones label instead of using tensAndOnes().");
assert(!/bg-gradient-to-(?:br|r)/.test(activityPresentationSource), "A live Level 1 activity uses the retired gradient-heavy card treatment.");
assert(!/[🤖🚀🛸🪐⭐💎🏁✨]/u.test(presentationSource), "A live Level 1 activity uses platform-dependent interface emoji.");

const sessionSource = fs.readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
assert(sessionSource.includes("saveNumberWeeklyQuizAttempt(") && sessionSource.includes("questionResults: replayQuestionResults"), "Level 1 quizzes do not use canonical attempt saving and replay snapshots.");
assert(sessionSource.includes("getRecommendedAssignedWeek(") && sessionSource.includes("p.requiredWeeks"), "Level 1 progression does not honour targeted weeks.");
// The final week has no weekly quiz: a typed Week 12 quiz link goes to the post-test (scripts/final-week-quiz-route-test.ts).
assert(/if \(isFinalProgramWeek\(isMeasurementRealm \? "measurement" : "number", year, week\)\) return \[\];/.test(sessionSource), "A final-week quiz link still builds a weekly quiz.");
assert(!sessionSource.includes("Math.min(12, Number(week) + 1)"), "The final Level 1 quiz still attempts to unlock a non-existent week.");

console.log("Level 1 Number Nexus full-year audit passed.");
console.log(`Curriculum: 12/12 weeks, ${curriculumChecks}/36 lessons aligned.`);
console.log(`Lesson generation: ${lessonSamples}/${lessonSamples} sampled tasks valid across easy, medium and hard.`);
console.log(`Weekly quizzes: 12/12 routes, ${quizChecks}/180 questions valid, exact 5-5-5, 80% pass threshold.`);
console.log(`Assessments: ${pretest.length}/20 Pre-Test and ${posttest.length}/20 Post-Test questions valid, 85% Post-Test threshold.`);
