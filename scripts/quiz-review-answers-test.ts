// X4 (approved 29 Dec 2026): a weekly quiz review shows the child's answer, the right answer and
// the item's explanation, in words, in every realm, as the lesson wrong-answer sheet does.
// Nothing new goes to the server: the hands-on answer is kept on the device for the review.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { getProgramForYear } from "@/data/programs/index";
import { getCurriculumPlan } from "@/data/programs/genres";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { getStarpathQuizTasks } from "@/data/activities/starpath/ground/week1Quiz";
import { getLastProgramWeek } from "@/lib/program-weeks";
import { measureObjectWords, orderSoFarWords, practiceTaskReview, recordReviewAnswer, reviewAnswerText } from "@/lib/practice-task-answer";
import { writeSessionQuizModule } from "@/scripts/content-guards/session-quiz-module";
import { typedQuantityWords } from "@/lib/typed-answers";
import { correctAnswerForReview, studentAnswerForReview } from "@/lib/voyage-review-answer";
import { reportedOrTapped } from "@/lib/tapped-choice";
import { getQuestionCorrectAnswer } from "@/lib/lesson-answer";
import { typedBoxesFor } from "@/lib/starpath-level4-6-hands-on";
import { buildLevelOneVoyageQuiz } from "@/data/activities/starpath/level1/voyageQuiz";
import { buildStatisticaLevel1WeeklyQuiz } from "@/data/activities/statistica/level1";

const root = process.cwd();
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
// What a child must never read in a review: ids, saved objects, status markers and the old placeholders.
const RAW = /^(?:[{[]|(?:completed|correct|incorrect|undefined|null)$|[a-z]{1,4}\d+(?:[_-]\d+)*$|[a-z]+(?:_[a-z0-9]+)+$|[a-z]+(?:-[a-z]+)*-\d+$)/i;
const OLD_PLACEHOLDERS = /Incorrect attempt|See the correct option/;
const assertWords = (value: string | null | undefined, where: string) => {
  if (value == null) return;
  assert.ok(!RAW.test(value.trim()), `${where} shows a code: ${JSON.stringify(value)}`);
};
type Labelled = { id: string; label: string };
const firstOption = (task: PracticeTask): Labelled | null => {
  const options = (task as { options?: unknown }).options;
  const option = Array.isArray(options) ? (options as Labelled[]).find((item) => typeof item?.id === "string" && typeof item?.label === "string") : null;
  return option ?? null;
};
// Every option id in a realm quiz bank, so a pressed option is checked to read in words.
const optionIds = (task: PracticeTask): string[] => {
  const options = (task as { options?: unknown }).options;
  return Array.isArray(options) ? (options as { id?: unknown }[]).flatMap((item) => (typeof item?.id === "string" ? [item.id] : [])) : [];
};

// 1. Words, never codes.
assert.equal(reviewAnswerText("true"), "Yes");
assert.equal(reviewAnswerText("false"), "No");
assert.equal(reviewAnswerText(JSON.stringify({ degrees: 40 })), "40°");
assert.equal(reviewAnswerText("c0_0"), null);
assert.equal(reviewAnswerText("incorrect"), null);
assert.equal(reviewAnswerText("completed"), null);
assert.equal(reviewAnswerText("1,200"), "1,200");
assert.equal(reviewAnswerText("3/4"), "3/4");
assert.equal(reviewAnswerText("17:05"), "17:05");
const collect = { kind: "statisticaCollect", categories: [{ id: "apple", label: "Apple" }, { id: "pear", label: "Pear" }] } as unknown as PracticeTask;
assert.equal(reviewAnswerText(JSON.stringify({ collected: ["c0_0", "c1_0"], chosen: "apple" }), collect), "Apple");
assert.equal(reviewAnswerText("2,5", collect), "Apple: 2, Pear: 5");
assert.equal(reviewAnswerText("pear", collect), "Pear");
const disguise = { kind: "starpathShapeDisguise", options: [{ id: "quiz-close-101", shape: "rectangle" }, { id: "quiz-shape-101", shape: "triangle" }] } as unknown as PracticeTask;
assert.equal(reviewAnswerText("quiz-close-101", disguise), "Rectangle");
assert.equal(reviewAnswerText("quiz-other-102"), null);

// 2. The session quiz (Number Nexus and Measurelands, Ground to Level 6): every missed hands-on
//    item carries the child's answer, the right answer and its explanation into the review.
const session = await import(pathToFileURL(writeSessionQuizModule(root, path.join(fs.mkdtempSync(path.join(os.tmpdir(), "quiz-review-")), "session-quiz.mjs"))).href);
let handsOn = 0;
let fromTask = 0;
for (const year of ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"]) {
  for (const isMeasurementRealm of [false, true]) {
    const realmId = isMeasurementRealm ? "measurement" : "number";
    const plan = isMeasurementRealm ? getCurriculumPlan(year, "measurement") : getProgramForYear(year);
    for (let week = 1; week < getLastProgramWeek(realmId, year); week += 1) {
      const where = `${realmId} ${year} Week ${week}`;
      const questions = session.buildQuizQuestionsFor({ year, week: String(week), isMeasurementRealm, quizWeekPlan: plan.find((item: { week: number }) => item.week === week) });
      if (!Array.isArray(questions) || questions.length === 0) continue;
      const tasks = questions.filter((question: { kind: string }) => question.kind === "practiceTask");
      if (tasks.length === 0) continue;
      // What the cards report: an option id (or a typed value) for the child, and, for some, the right answer.
      const recorded = Object.fromEntries(tasks.map((question: { id: string; practiceTask: PracticeTask }, index: number) => [question.id, {
        attempted: true,
        correct: false,
        review: recordReviewAnswer(firstOption(question.practiceTask)?.id ?? "7", index % 2 ? "42 cm" : null),
      }]));
      const items = session.buildQuizMistakeReviewItems(questions, {}, {}, {}, {}, {}, {}, recorded, week, {}, false);
      for (const item of items) {
        const question: { id: string; kind: string; practiceTask?: PracticeTask; feedbackIncorrect?: string } | undefined = questions.find((candidate: { id: string }) => candidate.id === item.id);
        assertWords(item.studentAnswer, `${where} Q${item.questionNumber} "Your answer"`);
        assertWords(item.correctAnswer, `${where} Q${item.questionNumber} "Correct answer"`);
        if (question?.kind !== "practiceTask") continue;
        handsOn += 1;
        const task = question.practiceTask as PracticeTask;
        const index = tasks.indexOf(question);
        const option = firstOption(task);
        assert.equal(item.studentAnswer, option ? option.label : "7", `${where} Q${item.questionNumber} drops the child's answer.`);
        if (index % 2) assert.equal(item.correctAnswer, "42 cm", `${where} Q${item.questionNumber} drops the right answer the card reported.`);
        else if (item.correctAnswer) fromTask += 1;
        assert.ok(!OLD_PLACEHOLDERS.test(`${item.studentAnswer} ${item.correctAnswer}`), `${where} Q${item.questionNumber} still shows a placeholder.`);
        const wrong = (task as { feedback?: { wrong?: string } }).feedback?.wrong;
        assert.equal(item.explanation, question.feedbackIncorrect ?? (wrong?.trim() ? wrong : practiceTaskReview(task).explanation), `${where} Q${item.questionNumber} does not explain the item.`);
      }
    }
  }
}
assert.ok(handsOn > 500, `Only ${handsOn} hands-on session quiz items were reviewed.`);

// 2a. Every missed session quiz question names its right answer: a reading with its unit, the right picture
//     in words, the right order or time, never the "See the worked example" stand-in (LATER-035, 036, 042).
let named = 0;
for (const year of ["Prep", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"]) {
  for (const isMeasurementRealm of [false, true]) {
    const realmId = isMeasurementRealm ? "measurement" : "number";
    const plan = isMeasurementRealm ? getCurriculumPlan(year, "measurement") : getProgramForYear(year);
    for (let week = 1; week < getLastProgramWeek(realmId, year); week += 1) {
      const questions = session.buildQuizQuestionsFor({ year, week: String(week), isMeasurementRealm, quizWeekPlan: plan.find((item: { week: number }) => item.week === week) });
      if (!Array.isArray(questions) || questions.length === 0) continue;
      for (const item of session.buildQuizMistakeReviewItems(questions, {}, {}, {}, {}, {}, {}, {}, week, {}, false)) {
        const question = questions.find((candidate: { id: string }) => candidate.id === item.id);
        if (question?.kind !== "practiceTask" && question?.kind !== "lessonActivity") continue;
        assert.ok(item.correctAnswer, `${realmId} ${year} Week ${week} Q${item.questionNumber} "${question.prompt}": no "Correct answer", so the review says "See the worked example".`);
        // A many-part investigation names the maths for each part, not one line for all (LATER-043).
        assert.notEqual(item.explanation, "Choose the right maths for each part.", `${realmId} ${year} Week ${week} Q${item.questionNumber}: the reason does not say which maths each part needs.`);
        named += 1;
      }
    }
  }
}
assert.ok(named > 700, `Only ${named} session quiz items were checked for a right answer.`);

// 2b. Measurelands ruler and perimeter items (Level 4 W4 and the Levels 3–6 perimeter weeks): the right answer
//     is the length with its unit ("13 cm", "34 m") or the right choice, never a bare number or the
//     "See the worked example" placeholder; a typed wrong answer carries its unit ("3 cm").
let lengths = 0;
for (const year of ["Year 3", "Year 4", "Year 5", "Year 6"]) {
  const plan = getCurriculumPlan(year, "measurement");
  for (let week = 1; week < getLastProgramWeek("measurement", year); week += 1) {
    const questions = session.buildQuizQuestionsFor({ year, week: String(week), isMeasurementRealm: true, quizWeekPlan: plan.find((item: { week: number }) => item.week === week) });
    for (const question of Array.isArray(questions) ? questions : []) {
      const task = (question as { practiceTask?: PracticeTask }).practiceTask;
      const asked = task?.kind === "perimeterCalc" ? !["intro", "measureEvery"].includes(task.scene) : task?.kind === "rulerMeasure" && typeof task.correctAnswer === "number";
      if (!task || !asked) continue;
      const right = practiceTaskReview(task).correctAnswer ?? "";
      assert.match(right, /^(\d+(\.\d+)? (cm|m)|Yes — that's right|No — a side was missed)$/, `${year} Week ${week} measurement "${(task as { prompt: string }).prompt}": the right answer reads ${JSON.stringify(right)}`);
      lengths += 1;
    }
  }
}
assert.ok(lengths > 20, `Only ${lengths} Measurelands ruler and perimeter quiz items were checked.`);
assert.equal(typedQuantityWords("3", "cm"), "3 cm");
assert.equal(typedQuantityWords("3 cm", "cm"), "3 cm");
assert.equal(typedQuantityWords("30", "°"), "30°");
assert.equal(typedQuantityWords("20", "°C"), "20 °C");
for (const [file, report] of [
  ["components/measurelands/MeasureTypedNumber.tsx", "onWrong(typedQuantityWords(text, unit))"],
  ["components/measurelands/MeasurelandsRulerCard.tsx", 'onWrong(typedQuantityWords(typed ?? "", "cm"))'],
  ["components/measurelands/MeasurelandsSurveyorCard.tsx", "onWrong(typedQuantityWords(typed, unit))"],
  ["components/measurelands/MeasurelandsSurveyorCard.tsx", "onWrong(o.label)"],
] as const) assert.ok(read(file).includes(report), `${file} no longer reports the child's typed length with its unit.`);

// 3. The realm quizzes (Starpath, Statistica, Chance Hollow, Pattern Peaks; Levels 7–8 share the
//    component): an option id the child pressed reads as its label, and the right answer is words.
const banks: [string, PracticeTask[] | null][] = [];
for (const level of ["ground", "level-1", "level-2", "level-3", "level-4", "level-5", "level-6"]) for (let week = 1; week <= 7; week += 1) banks.push([`Starpath ${level} W${week}`, getStarpathQuizTasks(level, week)]);
for (let level = 1; level <= 6; level += 1) for (let week = 1; week <= 5; week += 1) banks.push([`Statistica L${level} W${week}`, getStatisticaWeeklyQuizTasks(level, week)]);
for (let level = 3; level <= 6; level += 1) for (let week = 1; week <= 5; week += 1) banks.push([`Chance L${level} W${week}`, getChanceHollowWeeklyQuizTasks(level, week)]);
for (let level = 3; level <= 6; level += 1) for (let week = 1; week <= 7; week += 1) banks.push([`Pattern L${level} W${week}`, getPatternPeaksWeeklyQuizTasks(level, week)]);
let realmItems = 0;
for (const [where, tasks] of banks) {
  for (const [index, task] of (tasks ?? []).entries()) {
    const option = firstOption(task);
    if (option) assert.equal(reviewAnswerText(option.id, task), option.label, `${where} Q${index + 1}: a pressed option does not read as its label.`);
    for (const id of optionIds(task)) assertWords(reviewAnswerText(id, task), `${where} Q${index + 1} pressed option ${id}`);
    assertWords(practiceTaskReview(task).correctAnswer, `${where} Q${index + 1} "Correct answer"`);
    realmItems += 1;
  }
}
assert.ok(realmItems > 1000, `Only ${realmItems} realm quiz items were checked.`);

// 4. Every quiz component routes its review through the shared words-only helpers.
const sessionSource = read("app/session/page.tsx");
assert.match(sessionSource, /markWrong: \(studentAnswer, correctAnswer\) =>[\s\S]{0,200}review: recordReviewAnswer\(reportedOrTapped\(studentAnswer, quizTappedWordsRef\.current\[question\.id\] \?\? null\), correctAnswer\)/, "The session quiz drops the hands-on answer.");
// A card that reports a wrong answer without saying what was picked (a bare onWrong()) still gets "Your
// answer": the words of the choice the child tapped fill in, in the session quiz, the realm quizzes and lessons.
assert.equal(reportedOrTapped(undefined, "Jug B"), "Jug B");
assert.equal(reportedOrTapped(null, "Jug B"), "Jug B");
assert.equal(reportedOrTapped("3 cm", "Jug B"), "3 cm", "the card's own report wins");
assert.equal(reportedOrTapped("", "Jug B"), "", "an emptied typed box is not replaced");
assert.equal(reportedOrTapped(undefined, null), undefined);
assert.match(read("components/starpath/StarpathVoyageQuiz.tsx"), /const given = reportedOrTapped\(response, tapped\);\s*answer\(false, given == null \? undefined : String\(given\)\);/, "The realm quiz drops the tapped choice.");
assert.match(read("components/PracticeRunner.tsx"), /const given = reportedOrTapped\(studentAnswer, tapped\);[\s\S]{0,900}chosenOptionLabel\(task, String\(given\)\)/, "Lesson wrong sheets drop the tapped choice.");
assert.match(sessionSource, /practiceTaskReview\(task, quizLessonActivityResults\[question!\.id\]\?\.review\)/, "The session quiz review ignores the saved answer.");
assert.doesNotMatch(sessionSource, /See the correct option/, "The session quiz review still says 'See the correct option'.");
// The Ground and Level 1 Measurelands quiz cards (and Level 5 24-hour time) report what the child chose, in words.
for (const [file, report] of [
  ["components/measurelands/MeasurelandsCompareTaskCard.tsx", "onWrong(measureObjectWords(task.objects, item.id) ?? item.label)"],
  ["components/measurelands/MeasurelandsPathTaskCard.tsx", "onWrong(measurePathLabel(path))"],
  ["components/measurelands/MeasurelandsValidityTaskCard.tsx", "onWrong(explorerLabel(idx))"],
  ["components/measurelands/MeasurelandsTime24Card.tsx", "onWrong(o)"],
  ["components/measurelands/MeasurelandsDurationUnitCard.tsx", "onWrong(aboutLabel(u))"],
  ["components/measurelands/MeasurelandsDurationUnitCard.tsx", "onWrong(item.label)"],
  // Level 4-6 picture choices and built times report the same words the review names the right one with.
  ["components/measurelands/MeasurelandsAreaCard.tsx", "onWrong(AREA_FILL_WORDS[o.fillType])"],
  ["components/measurelands/MeasurelandsAreaCard.tsx", "onWrong(areaSplitWords(o))"],
  ["components/measurelands/MeasurelandsAreaCard.tsx", "onWrong(areaSplitWords({ orient, pos }))"],
  ["components/measurelands/MeasurelandsAreaCard.tsx", "onWrong(orderSoFarWords([...tapped, label]))"],
  ["components/measurelands/MeasurelandsTimetableCard.tsx", "onWrong(timetableRowWords(r))"],
  ["components/measurelands/MeasurelandsToolChoiceCard.tsx", "onWrong(value)"],
  ["components/measurelands/MeasurelandsToolChoiceCard.tsx", "onWrong(tool.label)"],
  ["components/measurelands/MeasurelandsTimeQuestCard.tsx", "onWrong(fmtDur(h * 60 + m))"],
  ["components/measurelands/MeasurelandsTimeQuestCard.tsx", "onWrong(fmtTime(toMin()))"],
  ["components/measurelands/MeasurelandsTimeQuestCard.tsx", "onWrong(fmtTime(finish))"],
] as const) assert.ok(read(file).includes(report), `${file} no longer reports the child's answer.`);
// The lesson wrong sheet keeps "Your answer" readable (LATER-038, LATER-041): a long answer is 20px, never
// 18px, and is not struck through; a short one keeps only a light strike line.
const wrongSheet = read("components/lesson/LessonWrongSheet.tsx");
assert.match(wrongSheet, /isLong\(value, text\) \? "text-xl leading-snug" : "text-2xl"/, "A long answer on the wrong sheet shrinks below 20px.");
assert.match(wrongSheet, /strikeStudentAnswer && !isLong\(studentAnswer, longAnswerText\?\.student\) \? "line-through decoration-2 decoration-orange-200\/60" : ""/, "A long answer is struck through, or the strike line hides the letters.");
assert.doesNotMatch(wrongSheet, /text-lg leading-snug|decoration-\[3px\]/, "The wrong sheet still has the small size or the heavy strike line.");
const voyage = read("components/starpath/StarpathVoyageQuiz.tsx");
const voyageWords = read("lib/voyage-review-answer.ts");
assert.match(voyage, /import \{ correctAnswerForReview, studentAnswerForReview \} from "@\/lib\/voyage-review-answer";/, "The realm quiz review no longer uses the shared review words.");
assert.match(voyageWords, /reviewAnswerText\(response, task\) \?\? "Incorrect attempt";/, "The realm quiz review can show a raw answer.");
assert.match(voyageWords, /reviewAnswerText\(taskCorrectAnswer\(task\), task\)/, "The realm quiz review can show a raw right answer.");
assert.match(voyage, /getPracticeTaskWrongExplanation\(reviewTask\)/, "The realm quiz review does not use the item's explanation.");
// Ground and Level 1 Starpath and Level 1 Statistica (every attempt): both review lines are words for
// every question and every choice, never an id ("pic-5-0") or "See the data model shown in the question".
const earlyBanks: [string, PracticeTask[]][] = [];
for (let week = 1; week <= 8; week += 1) earlyBanks.push([`Starpath Ground W${week}`, getStarpathQuizTasks("ground", week) ?? []]);
for (let attempt = 0; attempt < 3; attempt += 1) for (let week = 1; week <= 8; week += 1) {
  try { earlyBanks.push([`Starpath L1 W${week} A${attempt}`, buildLevelOneVoyageQuiz(week, attempt)]); } catch { /* no quiz that week */ }
  earlyBanks.push([`Statistica L1 W${week} A${attempt}`, buildStatisticaLevel1WeeklyQuiz(week, attempt) ?? []]);
}
let earlyItems = 0;
for (const [where, tasks] of earlyBanks) for (const [index, task] of tasks.entries()) {
  const correct = correctAnswerForReview(task);
  assert.ok(!/See the data model/.test(correct), `${where} Q${index + 1}: "Correct answer" is the old placeholder.`);
  assertWords(correct, `${where} Q${index + 1} "Correct answer"`);
  const placements = ((task as { placements?: { id: string }[] }).placements ?? []).map((placement) => placement.id);
  for (const id of [...optionIds(task), ...placements]) {
    const words = studentAnswerForReview(task, id);
    assert.ok(!OLD_PLACEHOLDERS.test(words), `${where} Q${index + 1} pressed ${id}: "Your answer" is a placeholder.`);
    assertWords(words, `${where} Q${index + 1} pressed ${id}`);
  }
  earlyItems += 1;
}
assert.ok(earlyItems > 500, `Only ${earlyItems} Ground and Level 1 realm quiz items were checked.`);
// Levels 2-6 Starpath: every question names its right answer (a route that works, a grid reference, a repaired
// tile, the fewest cubes), never "See the data model shown in the question" (LATER-034), and a Level 3 reason
// is about the question's own object or map, not one line pasted on every card.
let upperItems = 0;
for (const level of ["level-2", "level-3", "level-4", "level-5", "level-6"]) for (let week = 1; week <= 8; week += 1) {
  for (const [index, task] of (getStarpathQuizTasks(level, week) ?? []).entries()) {
    const correct = correctAnswerForReview(task);
    assert.ok(!/See the data model/.test(correct), `Starpath ${level} W${week} Q${index + 1} (${task.kind}): "Correct answer" is the old placeholder.`);
    assert.doesNotMatch(correct, /cyan/i, `Starpath ${level} W${week} Q${index + 1}: a colour reads "cyan".`);
    const why = practiceTaskReview(task).explanation;
    if (level === "level-3" && task.kind !== "starpathMapCreate") assert.doesNotMatch(why, /Check each position word/, `Starpath Level 3 W${week} Q${index + 1} (${task.kind}): the reason is the map line, not about this question.`);
    upperItems += 1;
  }
}
// Ground Measurelands: the same object in three sizes is told apart by size, never "Rocket, Rocket, Rocket" (LATER-033).
const vines = [{ id: "s", label: "Vine", compareValue: 2, axis: "length" }, { id: "m", label: "Vine", compareValue: 5, axis: "length" }, { id: "l", label: "Vine", compareValue: 9, axis: "length" }];
assert.deepEqual(vines.map((vine) => measureObjectWords(vines, vine.id)), ["Short vine", "Medium vine", "Long vine"]);
assert.equal(measureObjectWords([{ id: "a", label: "Robot", compareValue: 6, axis: "height" }, { id: "b", label: "Mini Robot", compareValue: 3, axis: "height" }], "a"), "Robot", "different objects keep their own names");
assert.equal(measureObjectWords([{ id: "a", label: "Snake", compareValue: 3, axis: "length" }, { id: "b", label: "Snake", compareValue: 6, axis: "length" }, { id: "c", label: "Snake", compareValue: 6, axis: "length" }], "b"), "Long snake", "two the same share a size word");
assert.equal(practiceTaskReview({ kind: "measurementCompare", scene: "order", prompt: "Put them in order.", objects: vines, orderedIds: ["s", "m", "l"] } as unknown as PracticeTask).correctAnswer, "Short vine, then medium vine, then long vine");
assert.equal(practiceTaskReview({ kind: "measurePath", scene: "count", prompt: "Count the footsteps.", unitLabel: "footsteps", pathLength: 7, correctAnswer: 7 } as unknown as PracticeTask).correctAnswer, "7 footsteps", "a path is counted in its own units");
// A lesson order marked tap by tap shows the order the child built (LATER-039), never "Then angle A" or "school day next".
assert.equal(orderSoFarWords(["angle B"]), "Angle B first");
assert.equal(orderSoFarWords(["pencil", "crayon"]), "Pencil, then crayon");
for (const file of fs.readdirSync(path.join(root, "components/measurelands")).filter((name) => name.endsWith(".tsx"))) {
  assert.doesNotMatch(read(`components/measurelands/${file}`), /onWrong\(`[^`]*(?:Started with|\bThen\b|\bnext)`\)/, `${file} reports a wrong order tap as a fragment ("Then …", "… next").`);
}
// Level 4 Number "Build an algorithm": the right answer is the instructions in order, not output 4 ("54").
const algorithm = { kind: "skip_count", mode: "algorithm_create", prompt: "Build an algorithm.", sequence: [6, 12, 18, 24], answer: 24, options: [], step: 6, expectedInstructions: ["Start with 6 as output 1.", "Add 6 to make the next output.", "Stop after output 4."] };
assert.equal(getQuestionCorrectAnswer(algorithm as never), "Start with 6 as output 1. → Add 6 to make the next output. → Stop after output 4.");
assert.match(read("components/activities/SkipCount.tsx"), /onWrong\?\.\(builtInstructions\.join\(" → "\), \{ entered: builtInstructions\.join\(" → "\), correct: expected\.join\(" → "\) \}\)/, "The algorithm builder's sheet drops the right instruction order.");
// Levels 4-6 Starpath typed boxes show the answer the quiz holds after Back (the L6 Week 3 report: "Answer
// recorded" over empty, open boxes); a test's stored record is not read as an answer.
const typedOptions = [{ id: "a", label: "(3, \u22122)" }, { id: "n1", label: "1 face" }, { id: "c", label: "C2" }];
assert.deepEqual(typedBoxesFor("point", "a", typedOptions), ["3", "-2"]);
assert.deepEqual(typedBoxesFor("point", "(4, \u22121)", typedOptions), ["4", "-1"]);
assert.deepEqual(typedBoxesFor("count", "n1", typedOptions), ["1"]);
assert.deepEqual(typedBoxesFor("reference", "D4", typedOptions), ["D4"]);
assert.equal(typedBoxesFor("point", "assessment-v1:q3:starpathCoordinate:0", typedOptions), undefined);
assert.equal(typedBoxesFor("point", undefined, typedOptions), undefined);
for (const card of ["StarpathCartesianCard", "StarpathCoordinateCard", "StarpathGridReferenceCard", "StarpathNetCard"]) {
  assert.match(read("components/TaskRenderer.tsx"), new RegExp(`<${card} [^\\n]*assessmentAnswer=\\{assessmentAnswer\\}`), `${card} is not given the answer the quiz holds.`);
  assert.match(read(`components/starpath/${card}.tsx`), /saved=\{assessmentAnswer\}/, `${card} does not show the answer the quiz holds.`);
}
const drive = getStarpathQuizTasks("level-3", 6)!.find((task) => task.kind === "starpathSteer" && task.mode === "drive")!;
assert.equal(studentAnswerForReview(drive, "left,forward,forward"), "Turn left, Go forward, Go forward", "A rover drive reads in the card's words.");
assert.ok(upperItems > 400, `Only ${upperItems} Level 2-6 Starpath quiz items were checked.`);
for (const file of ["app/level8/quiz/page.tsx", "app/level7/quiz/page.tsx"]) assert.ok(fs.existsSync(path.join(root, file)));
assert.match(read("components/lesson/level8/QuizClient.tsx"), /StarpathVoyageQuiz/, "Level 8 quizzes no longer use the shared quiz review.");
assert.match(read("components/lesson/cave7/Cave7QuizClient.tsx"), /StarpathVoyageQuiz/, "Level 7 quizzes no longer use the shared quiz review.");

console.log(`Quiz review answers passed: ${handsOn} session hands-on items carry the child's answer, the right answer and the explanation (${fromTask} right answers from the task itself); ${realmItems} realm quiz items read in words.`);
