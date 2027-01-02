import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { generateQuestion } from "@/data/activities/year2/lessonEngine";
import { YEAR5_PROGRAM } from "@/data/programs/year5";
import { generatePatternPeaksQuestion } from "@/data/activities/patternPeaks/generator";
import { PATTERN_PEAKS_PROGRAMS } from "@/data/programs/patternPeaks";
import { getChanceHollowLevel5TaskSet } from "@/data/activities/chanceHollow/level5";
import { getStatisticaLevel5TaskSet, STATISTICA_LEVEL5_LESSON_IDS } from "@/data/activities/statistica/level5";
import { resolveY5MeasurelandsLessonTask } from "@/data/activities/year5Measurelands/registry";
import { LEVEL_FIVE_LESSON_CONTENT } from "@/data/activities/starpath/level5";
import { LEVEL5_METHOD_HINT, level5LessonHint, methodHintBeforeAnswer } from "@/lib/level5-lesson-hint";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";

// Level 5 lesson hints are method lines only: what to look at, never the result. The December 2026
// round-2 recheck found Defend the Verdict's Chance Hint showing "Gold came up 20 times out of all 36
// results: 20/36" before the child answered, because the lesson bar read the task's wrong-answer
// explanation. This draws every Level 5 lesson in every realm, many times, and fails if the hint a
// child can open before answering contains that item's answer.
const RUNS = 150;
const ctx = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" as const };

const norm = (text: string) => text.toLowerCase().replace(/[−–—]/g, "-").replace(/\s+/g, " ").trim();
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// A yes/no or true/false answer is a judgement, not a value a hint can quote.
const JUDGEMENT = /^(yes|no|true|false)$/;

/** Whether the hint quotes the answer as a whole value ("20/36" in "...: 20/36.", but not "6" in "36"). */
export function hintGivesAnswer(hint: string, answer: string) {
  const value = norm(answer).replace(/\.$/, "");
  if (!value || JUDGEMENT.test(value)) return false;
  return new RegExp(`(?<![\\w./%$])${escape(value)}(?![\\w/%]|\\.\\d)`).test(norm(hint));
}

/**
 * Whether the hint hands over the unit size when the question asks how many units: "Each part is 25%."
 * for "100% is split into 4 equal parts. How many parts make 25%?" leaves one division, and when the
 * target is one part it is the answer (Level 5 round 4, Number Week 10 Lesson 3).
 */
export function hintGivesUnitSize(prompt: string, hint: string) {
  if (!/\bhow many\b/i.test(prompt)) return false;
  return /\b(?:each|one|every|a single)\s+[a-z]+\s+(?:is|are|has|holds|makes|shows|is worth|equals|=)\s*\$?\d/i.test(norm(hint));
}

/**
 * Whether the hint states a pattern's step when the question asks for a term: "The numbers increase by
 * 25 each time." for "Type the missing number in the pattern 75, 100, __, 150, 175." leaves one
 * addition, and finding the step is the skill (Level 5 round 5, Number Week 4 Lesson 1).
 */
export function hintGivesStep(prompt: string, hint: string) {
  if (!/__|\b(?:missing (?:number|term)|comes next|next (?:number|term)|belongs next|which number fits)\b/i.test(prompt)) return false;
  return /\b(?:(?:increase|increases|increasing|decrease|decreases|decreasing|goes up|go up|going up|goes down|go down|grows|grow|rises|rise|falls|fall|jumps|jump|changes|change|counts|count|skips|skip)\s+(?:up\s+|down\s+)?by\s+\d|(?:add|adds|adding|subtract|subtracts|take away|takes away)\s+\d+(?:\s+(?:each|every)\s+(?:time|term|step))?|(?:step|difference|gap|jump|rule)(?:\s+size)?\s+(?:is|of|=)\s+\+?\d|[+−-]\s*\d+\s+(?:each|every)\s+(?:time|term|step))/i.test(norm(hint));
}

// The check itself must catch the failure it guards.
assert(hintGivesStep("Type the missing number in the pattern 75, 100, __, 150, 175.", "The numbers increase by 25 each time."));
assert(hintGivesStep("Type the next number in this pattern: 130, 145, 160, 175, __.", "The numbers go up by 15 each time."));
assert(hintGivesStep("What number comes next: 22, 33, 44, __?", "Add 11 each time."));
assert(!hintGivesStep("Type the missing number in the pattern 75, 100, __, 150, 175.", "Find the difference between the terms, then use it to fill the gap."));
assert(!hintGivesStep("What number comes next: 22, 33, 44, __?", "Find the difference between the terms, then add it to the last term."));
assert(!hintGivesStep("What is the fourth positive multiple of 6?", "Count 4 equal jumps of 6."));
assert(hintGivesUnitSize("100% is split into 4 equal parts. How many parts make 25%?", "Each part is 25%."));
assert(hintGivesUnitSize("100% is split into 5 equal parts. How many parts make 60%?", "Each part is 20%."));
assert(!hintGivesUnitSize("100% is split into 4 equal parts. How many parts make 25%?", "Share 100% equally between the parts to find one part, then count how many parts make the percentage."));
assert(!hintGivesUnitSize("A pizza is cut into 4 equal slices. What percentage did Sam eat?", "Each slice is 25%."));
assert(hintGivesAnswer("Gold came up 20 times out of all 36 results: 20/36.", "20/36"));
assert(hintGivesAnswer("The 3 came up most often in this investigation, so…", "The 3 came up most often in this investigation"));
assert(!hintGivesAnswer("Use 6 × 6 to count every ordered pair.", "36"));
assert(!hintGivesAnswer("Count the 36 results.", "3"));

let checked = 0;
const failures: string[] = [];
const check = (where: string, hint: string | undefined | null, answers: Array<string | undefined>, prompt?: string) => {
  if (!hint) return;
  checked += 1;
  for (const answer of answers) if (answer && hintGivesAnswer(hint, answer)) failures.push(`${where}: hint "${hint}" gives the answer "${answer}"`);
  if (prompt && hintGivesUnitSize(prompt, hint)) failures.push(`${where}: hint "${hint}" gives the unit size for "${prompt}"`);
  if (prompt && hintGivesStep(prompt, hint)) failures.push(`${where}: hint "${hint}" gives the pattern's step for "${prompt}"`);
};

// The lesson bar (PracticeRunner) in Chance Hollow, Statistica, Measurelands and Starpath: the hint is
// level5LessonHint, which never reads a task's feedback.
const optionLabels = (task: { options?: Array<{ id: string; label: string }>; correctOptionIds?: string[] }) =>
  (task.correctOptionIds ?? []).map((id) => task.options?.find((option) => option.id === id)?.label);
function checkTask(where: string, task: PracticeTask | null) {
  if (!task) return;
  const hint = level5LessonHint(task);
  const feedback = (task as { feedback?: { correct?: string; wrong?: string } }).feedback;
  // The method line is its own field: a worked explanation on the wrong sheet is never the hint.
  if (feedback?.wrong && feedback.wrong !== hint) assert.notEqual(hint, feedback.wrong);
  assert.notEqual(hint, feedback?.correct, `${where}: the hint is the "Correct" line`);
  const prompt = (task as { prompt?: string }).prompt;
  if (task.kind === "mcq") check(where, hint, [task.answer], prompt);
  else if (task.kind === "statisticaGraph" || task.kind === "statisticaTally") check(where, hint, optionLabels(task), prompt);
  else if (task.kind === "statisticaSort") check(where, hint, [], prompt);
  else check(where, hint, [], prompt);
}
for (let week = 1; week <= 8; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
  const id = `y5-chance-w${week}-l${lesson}`;
  const set = getChanceHollowLevel5TaskSet(id);
  if (!set) continue;
  for (let run = 0; run < RUNS; run += 1) { checkTask(id, set.teaching(ctx)); for (const activity of set.activities) checkTask(id, activity(ctx)); }
}
for (const id of STATISTICA_LEVEL5_LESSON_IDS) {
  const set = getStatisticaLevel5TaskSet(id)!;
  for (let run = 0; run < RUNS; run += 1) { checkTask(id, set.teaching(ctx)); for (const activity of set.activities) checkTask(id, activity(ctx)); }
}
for (let week = 1; week <= 10; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
  const id = `y5-measurement-w${week}-l${lesson}`;
  for (let run = 0; run < RUNS; run += 1) checkTask(id, resolveY5MeasurelandsLessonTask(id, "medium"));
}
for (const [id, content] of Object.entries(LEVEL_FIVE_LESSON_CONTENT)) {
  const set = content.createTaskSet();
  for (let run = 0; run < 40; run += 1) { checkTask(id, set.teaching(ctx)); for (const activity of set.activities) checkTask(id, activity(ctx)); }
}

// Defend the Verdict: every step's hint is a method line, and its wrong sheet still explains with the chart's numbers.
{
  const set = getChanceHollowLevel5TaskSet("y5-chance-w6-l3")!;
  for (let run = 0; run < 300; run += 1) {
    const task = set.activities[0]!(ctx) as Extract<PracticeTask, { kind: "mcq" }>;
    assert(task.hint && task.hint !== task.feedback?.wrong, `Defend the Verdict has no method line of its own: ${task.prompt}`);
    assert(!/\d/.test(task.hint!), `Defend the Verdict's hint quotes a number: ${task.hint}`);
    assert(/\d/.test(task.feedback!.wrong), `Defend the Verdict's wrong sheet does not use the chart's numbers: ${task.feedback!.wrong}`);
  }
}

// The Number Nexus and Pattern Peaks lesson bar (Year2LessonEngine): the hint is the question's helper.
type Question = { prompt: string; answer?: string | number; correctAnswers?: string[]; helper?: string };
const questionAnswers = (question: Question) => [question.answer === undefined ? undefined : String(question.answer), ...(question.correctAnswers ?? [])];
for (const lesson of YEAR5_PROGRAM.flatMap((week) => week.lessons)) for (const activity of lesson.activities ?? []) {
  for (let run = 0; run < 40; run += 1) {
    const question = generateQuestion(5, lesson, activity) as Question | null;
    if (!question) continue;
    // Week 9 Lesson 2 compares two values with the 1/2 benchmark, and its helper must name 1/2
    // (qa:level5-lesson-integrity). When one of the two values is written 1/2 it can be the answer:
    // that is the benchmark the method names, not a giveaway, so it alone is not counted.
    const answers = lesson.id === "y5-w9-l2" && /^Which is larger:/.test(question.prompt) ? questionAnswers(question).filter((answer) => answer !== "1/2") : questionAnswers(question);
    check(`Number ${lesson.id}`, question.helper, answers, question.prompt);
  }
}
for (const lesson of PATTERN_PEAKS_PROGRAMS["Year 5"].flatMap((week) => week.lessons)) for (const activity of lesson.activities ?? []) {
  for (let run = 0; run < 40; run += 1) {
    const question = generatePatternPeaksQuestion(5, lesson, activity) as Question | null;
    if (question) check(`Pattern Peaks ${lesson.id}`, question.helper, questionAnswers(question), question.prompt);
  }
}

// Weekly quizzes give no help: the lessons' method lines never travel into a quiz task.
for (let week = 1; week <= 8; week += 1) for (const task of getChanceHollowWeeklyQuizTasks(5, week) ?? []) assert(!("hint" in task && task.hint), `Chance Hollow Level 5 Week ${week} quiz carries a hint`);
for (let week = 1; week <= 5; week += 1) for (const task of getStatisticaWeeklyQuizTasks(5, week) ?? []) assert(!("hint" in task && task.hint), `Statistica Level 5 Week ${week} quiz carries a hint`);

// The lesson bar reads the Level 5 hint from level5LessonHint, never from feedback.
const runner = readFileSync(path.join(process.cwd(), "components/PracticeRunner.tsx"), "utf8");
const hudLine = runner.split("\n").find((line) => line.includes("const hudHint ="));
assert(hudLine && hudLine.includes("level5LessonHint(task)") && !hudLine.includes("feedback"), "PracticeRunner's Level 5 hint must come from level5LessonHint, not feedback");
assert(!/feedback/.test(readFileSync(path.join(process.cwd(), "lib/level5-lesson-hint.ts"), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")), "level5LessonHint must not read feedback");
assert(LEVEL5_METHOD_HINT && !/\d/.test(LEVEL5_METHOD_HINT));
// Every other level (X-ALL-J02): before an answer, Hint shows a method line that never names the answer.
assert(hudLine && /status === "idle" \? methodHintBeforeAnswer\(task\)/.test(hudLine), "PracticeRunner must show the method line on Hint before an answer at every level");
assert.equal(methodHintBeforeAnswer({ kind: "mcq", prompt: "Which is likely?", answer: "Likely", options: ["Likely", "Unlikely"], hint: "It is likely." } as never), LEVEL5_METHOD_HINT);
assert.equal(methodHintBeforeAnswer({ kind: "mcq", prompt: "Which is likely?", answer: "Likely", options: ["Likely", "Unlikely"], hint: "Count the red parts." } as never), "Count the red parts.");

const unique = [...new Set(failures)];
assert.equal(unique.length, 0, `Level 5 hints that give the answer away:\n${unique.slice(0, 40).join("\n")}`);
console.log(`Level 5 hints: ${checked} hints across every realm's lessons, none gives the answer.`);
