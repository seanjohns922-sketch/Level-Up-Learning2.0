// qa:quiz-answer-tells — weekly quiz questions whose right answer can be found without the maths (LATER-008 to LATER-011).
//   1. The right choice is never the only long one: it is at most LONG_LIMIT longer than every other choice.
//      Level 4 Chance Hollow Weeks 1-5; Level 7 Measurelands Weeks 2-3 and Starpath Week 1 (quizzes and the same
//      lessons, which share their questions).
//   2. A Level 8 answer is never a number printed in its own question: Starpath Week 3 Lessons 2-3 (scale and
//      shadows; quizzes and lessons) and Pattern Peaks Week 4 quizzes (solving and checking equations; its lessons
//      keep their draws, and the worked examples taken from them). A first-wrong-line answer is a line number, not a
//      value, so it is not counted.
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { measurement7Question, measurement7Quiz } from "@/data/activities/year7Measurement/questions";
import { space7Question, space7Quiz } from "@/data/activities/year7Space/questions";
import { level8Question, level8Quiz } from "@/data/activities/level8/questions";
import { answerIsPrinted } from "@/data/activities/level8/shared";
import type { Level8Realm } from "@/lib/level8-config";

/** How much longer than every other choice the right one may be. */
const LONG_LIMIT = 0.15;
const ATTEMPTS = 120;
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
// Level 7 Measurelands Weeks 2-3 and Starpath Week 1: quizzes, and every role of the same lessons.
const level7: Array<[string, number, (week: number, attempt: number) => Array<{ prompt: string; options: string[]; answer: string }>, (week: number, lesson: number, seed: number, role: (typeof ROLES)[number]) => { prompt: string; options: string[]; answer: string }]> = [
  ["Measurelands", 2, measurement7Quiz, measurement7Question],
  ["Measurelands", 3, measurement7Quiz, measurement7Question],
  ["Starpath", 1, space7Quiz, space7Question],
];
for (const [realm, week, quiz, lessonQuestion] of level7) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) quiz(week, attempt).forEach((q, i) => checkChoices(`Level 7 ${realm} Week ${week} quiz (attempt ${attempt}) Q${i + 1}`, q));
  for (let lesson = 1; lesson <= 3; lesson++) for (const role of ROLES) for (let seed = 1; seed <= LESSON_SEEDS; seed++)
    checkChoices(`Level 7 ${realm} Week ${week} Lesson ${lesson} (${role}, seed ${seed})`, lessonQuestion(week, lesson, seed * 7919, role));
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
