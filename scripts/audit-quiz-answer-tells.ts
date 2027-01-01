// qa:quiz-answer-tells — weekly quiz questions whose right answer can be found without the maths (LATER-008 to LATER-011).
//   1. The right choice is never the only long one: it is at most LONG_LIMIT longer than every other choice.
//      Level 4 Chance Hollow Weeks 1-5; Level 7 Measurelands Weeks 2-3 and Starpath Week 1 (quizzes and the same
//      lessons, which share their questions), every choice whether it is shown or typed.
//      Level 4 Starpath Week 1 (quiz attempts and its three lessons). Every other Level 7 weekly quiz of every realm,
//      and every Level 7 Measurelands, Starpath, Pattern Peaks, Statistica and Chance Hollow lesson: the questions
//      that show their choices (a typed answer shows none).
//   2. A Level 8 answer is never a number printed in its own question: Starpath Week 3 Lessons 2-3 (scale and
//      shadows; quizzes and lessons) and Pattern Peaks Week 4 quizzes (solving and checking equations; its lessons
//      keep their draws, and the worked examples taken from them). A first-wrong-line answer is a line number, not a
//      value, so it is not counted.
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { buildLevelFourWeek1VoyageQuiz } from "@/data/activities/starpath/level4/compositeQuizzes";
import { createBuildOutlineTaskSet, createDifferentBuildTaskSet, createShapesWithinTaskSet } from "@/data/activities/starpath/level4/week1";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { number7Quiz } from "@/data/activities/year7Number/questions";
import { measurement7Question, measurement7Quiz } from "@/data/activities/year7Measurement/questions";
import { space7Question, space7Quiz } from "@/data/activities/year7Space/questions";
import { CAVE7_GENERATORS, cave7Quiz } from "@/data/activities/cave7/questions";
import { CAVE7_WEEK_COUNTS, type Cave7Realm } from "@/lib/cave7-config";
import { level7Answer } from "@/lib/level7-answer";
import { level8Question, level8Quiz } from "@/data/activities/level8/questions";
import { answerIsPrinted } from "@/data/activities/level8/shared";
import type { Level8Realm } from "@/lib/level8-config";

/** How much longer than every other choice the right one may be. */
const LONG_LIMIT = 0.15;
const ATTEMPTS = 120;
/** Quiz attempts in the sweep of every Level 7 week: quizzes draw from the lessons, which are swept LESSON_SEEDS times. */
const SWEEP_ATTEMPTS = 6;
const LESSON_SEEDS = 300;
const ROLES = ["fast_thinking", "reasoning", "apply_create"] as const;

const failures: string[] = [];
let checked = { choices: 0, printed: 0 };
const fail = (line: string) => { if (failures.length < 40) failures.push(line); };

/** The right choice is in words and more than LONG_LIMIT longer than every other choice. */
function onlyLong(options: readonly string[], answer: string) {
  const right = answer.trim();
  if (!/[a-z]{3,}/i.test(right)) return false;
  const others = options.map((o) => o.trim()).filter((o) => o !== right);
  return others.length >= 2 && right.length > (1 + LONG_LIMIT) * Math.max(...others.map((o) => o.length));
}
function checkChoices(where: string, q: { prompt: string; options?: readonly string[]; answer: unknown }) {
  if (!q.options || q.options.length < 3) return;
  checked.choices++;
  if (onlyLong(q.options, String(q.answer))) fail(`${where}: the right choice is the only long one — "${q.prompt.slice(0, 90)}" → "${q.answer}" among ${q.options.filter((o) => o !== q.answer).map((o) => `"${o}"`).join(", ")}`);
}

// 1. Level 4 Chance Hollow Weeks 1-5 (each week is one fixed quiz).
for (let week = 1; week <= 5; week++) {
  for (const [i, task] of (getChanceHollowWeeklyQuizTasks(4, week) ?? []).entries()) {
    if (task.kind === "chanceQuizQuestion") checkChoices(`Level 4 Chance Hollow Week ${week} quiz Q${i + 1}`, task);
  }
}
// Level 4 Starpath Week 1: quiz attempts and its three lessons. A composite task asks for a choice and, when it
// compares two builds, a reason.
function checkComposite(where: string, task: PracticeTask) {
  if (task.kind !== "starpathComposite") return;
  const label = (options: ReadonlyArray<{ id: string; label: string }>, id: string | undefined) => options.find((o) => o.id === id)?.label;
  for (const [options, id] of [[task.options, task.correctOptionId], [task.reasonOptions, task.correctReasonId]] as const) {
    const answer = options && label(options, id);
    if (options && answer) checkChoices(where, { prompt: task.prompt, options: options.map((o) => o.label), answer });
  }
}
for (let attempt = 0; attempt < ATTEMPTS; attempt++)
  buildLevelFourWeek1VoyageQuiz(attempt).forEach((task, i) => checkComposite(`Level 4 Starpath Week 1 quiz (attempt ${attempt}) Q${i + 1}`, task));
for (const [lesson, create] of [createShapesWithinTaskSet, createBuildOutlineTaskSet, createDifferentBuildTaskSet].entries()) {
  const { activities } = create();
  for (let seed = 1; seed <= LESSON_SEEDS; seed++) activities.forEach((next, i) => checkComposite(`Level 4 Starpath Week 1 Lesson ${lesson + 1} activity ${i + 1} (round ${seed})`, next()));
}

// Level 7. A weekly quiz for every week but the last (the post-test); lessons share their quizzes' questions.
type Level7Choice = { prompt: string; options?: string[]; answer: string; lessonId?: string };
type Level7Role = (typeof ROLES)[number];
const LEVEL7_NAME: Record<Cave7Realm, string> = { number: "Number Nexus", measurement: "Measurelands", space: "Starpath", pattern: "Pattern Peaks", statistics: "Statistica", chance: "Chance Hollow" };
const level7Quiz: Record<Cave7Realm, (week: number, attempt: number) => Level7Choice[]> = {
  number: number7Quiz, measurement: measurement7Quiz, space: space7Quiz,
  pattern: (week, attempt) => cave7Quiz("pattern", week, attempt), statistics: (week, attempt) => cave7Quiz("statistics", week, attempt), chance: (week, attempt) => cave7Quiz("chance", week, attempt),
};
// Number Nexus lessons are not swept: their find-the-wrong-step tasks offer "No mistake" beside "Step 1" to "Step 3".
const level7Lesson: Partial<Record<Cave7Realm, (week: number, lesson: number, seed: number, role: Level7Role) => Level7Choice>> = { measurement: measurement7Question, space: space7Question, ...CAVE7_GENERATORS };

// Measurelands Weeks 2-3 and Starpath Week 1: quizzes, and every role of the same lessons, every choice.
const strict: Array<[Cave7Realm, number]> = [["measurement", 2], ["measurement", 3], ["space", 1]];
for (const [realm, week] of strict) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) level7Quiz[realm](week, attempt).forEach((q, i) => checkChoices(`Level 7 ${LEVEL7_NAME[realm]} Week ${week} quiz (attempt ${attempt}) Q${i + 1}`, q));
  for (let lesson = 1; lesson <= 3; lesson++) for (const role of ROLES) for (let seed = 1; seed <= LESSON_SEEDS; seed++)
    checkChoices(`Level 7 ${LEVEL7_NAME[realm]} Week ${week} Lesson ${lesson} (${role}, seed ${seed})`, level7Lesson[realm]!(week, lesson, seed * 7919, role));
}
// Every other week of every realm: the questions that show their choices.
const checkShown = (where: string, q: Level7Choice) => { if (!level7Answer(q)) checkChoices(where, q); };
for (const realm of Object.keys(CAVE7_WEEK_COUNTS) as Cave7Realm[]) {
  const lessonQuestion = level7Lesson[realm];
  for (let week = 1; week <= CAVE7_WEEK_COUNTS[realm]; week++) {
    if (strict.some(([r, w]) => r === realm && w === week)) continue;
    if (week < CAVE7_WEEK_COUNTS[realm]) for (let attempt = 0; attempt < SWEEP_ATTEMPTS; attempt++)
      level7Quiz[realm](week, attempt).forEach((q, i) => checkShown(`Level 7 ${LEVEL7_NAME[realm]} Week ${week} quiz (attempt ${attempt}) Q${i + 1}`, q));
    if (lessonQuestion) for (let lesson = 1; lesson <= 3; lesson++) for (const role of ROLES) for (let seed = 1; seed <= LESSON_SEEDS; seed++)
      checkShown(`Level 7 ${LEVEL7_NAME[realm]} Week ${week} Lesson ${lesson} (${role}, seed ${seed})`, lessonQuestion(week, lesson, seed * 7919, role));
  }
}

// 2. Level 8: no answer printed in its own question.
function checkPrinted(where: string, q: { prompt: string; answer: unknown }) {
  checked.printed++;
  if (answerIsPrinted({ prompt: q.prompt, answer: String(q.answer) })) fail(`${where}: the answer ${q.answer} is printed in the question — "${q.prompt.slice(0, 120)}"`);
}
const level8: Array<[Level8Realm, string, number, number[], boolean]> = [["space", "Starpath", 3, [2, 3], true], ["pattern", "Pattern Peaks", 4, [1, 2, 3], false]];
for (const [realm, name, week, lessons, andLessons] of level8) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++)
    level8Quiz(realm, week, attempt).forEach((q, i) => { if (lessons.includes(q.lessonTag)) checkPrinted(`Level 8 ${name} Week ${week} quiz (attempt ${attempt}) Q${i + 1}`, q); });
  if (andLessons) for (const lesson of lessons) for (let seed = 1; seed <= LESSON_SEEDS; seed++)
    checkPrinted(`Level 8 ${name} Week ${week} Lesson ${lesson} (seed ${seed})`, level8Question(realm, week, lesson, seed * 7919));
}

if (failures.length) {
  console.error(`qa:quiz-answer-tells FAILED (${failures.length}${failures.length === 40 ? "+" : ""}):\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`qa:quiz-answer-tells passed: ${checked.choices} choice questions (no right answer more than ${LONG_LIMIT * 100}% longer than every other choice) and ${checked.printed} Level 8 questions (no answer printed in the question).`);
