import { CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS, MAX_SLOT_CYCLE_RUN, getChanceHollowWeeklyQuizTasks } from "../data/activities/chanceHollow/weeklyQuizBank";
import { longestSlotCycleRun } from "../lib/choice-order";
import { CHANCE_HOLLOW_PROGRAMS } from "../data/programs/chanceHollow";
import { isPracticeTaskSafe } from "../lib/task-safety";
import { isWeekCompleteForRealm, type WeekProgress } from "../lib/program-progress";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const failures: string[] = [];
const wordCount = (value: string) => value.trim().split(/\s+/).filter(Boolean).length;

if (CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS.length !== 20) {
  failures.push(`Expected 20 Chance Hollow quiz forms (Weeks 1-5 only), found ${CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS.length}.`);
}
for (const level of [3, 4, 5, 6]) {
  if (getChanceHollowWeeklyQuizTasks(level, 6) !== null) {
    failures.push(`Level ${level} incorrectly exposes a Week 6 weekly quiz instead of the post-test.`);
  }
}

const completedLessonsWithoutQuiz: WeekProgress = {
  lessonsCompleted: [true, true, true],
  quizCompleted: false,
};
const completedLessonsWithPassedQuiz: WeekProgress = {
  lessonsCompleted: [true, true, true],
  quizCompleted: true,
  quizBestScore: 100,
};
if (isWeekCompleteForRealm(completedLessonsWithoutQuiz, "chance", 5)) {
  failures.push("Chance Hollow Week 5 can be completed without passing its weekly quiz.");
}
if (!isWeekCompleteForRealm(completedLessonsWithPassedQuiz, "chance", 5)) {
  failures.push("Chance Hollow Week 5 is not completed after its lessons and a passed quiz.");
}
if (!isWeekCompleteForRealm(completedLessonsWithoutQuiz, "chance", 6)) {
  failures.push("Chance Hollow Week 6 incorrectly requires a weekly quiz after its lessons.");
}
if (isWeekCompleteForRealm({ lessonsCompleted: [true, true, false], quizCompleted: false }, "chance", 6)) {
  failures.push("Chance Hollow Week 6 completes before all three lessons are finished.");
}

for (const form of CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS) {
  const label = `Level ${form.level} Week ${form.week}`;
  const week = CHANCE_HOLLOW_PROGRAMS[form.level][form.week - 1];
  if (!week || week.lessons.length !== 3) failures.push(`${label} has no complete three-lesson program.`);
  if (form.tasks.length !== 15) failures.push(`${label} has ${form.tasks.length} questions instead of 15.`);

  form.tasks.forEach((task, index) => {
    if (/\bcyan\b/i.test(JSON.stringify(task))) failures.push(`${label} question ${index + 1} must call the colour blue.`);
    if (task.kind !== "chanceQuizQuestion") failures.push(`${label} question ${index + 1} is not an independent Chance quiz item.`);
    if (!isPracticeTaskSafe(task)) failures.push(`${label} question ${index + 1} fails task safety.`);
    if (!("speakText" in task) || typeof task.speakText !== "string" || !/Options: |Option 1: /.test(task.speakText)) {
      failures.push(`${label} question ${index + 1} is missing complete question-and-answer voice copy.`);
    }
    if (form.level >= 5 && task.kind === "chanceQuizQuestion") {
      if (!task.visual) failures.push(`${label} question ${index + 1} has no supporting visual.`);
      if (wordCount(task.prompt) > 16) failures.push(`${label} question ${index + 1} is too wordy (${wordCount(task.prompt)} words).`);
      if (task.options.some((option) => wordCount(option) > 13)) failures.push(`${label} question ${index + 1} has an answer option longer than 13 words.`);
      if (task.prompt.startsWith("At the ")) failures.push(`${label} question ${index + 1} uses decorative location filler.`);
    }
  });

  const signatures = new Set(form.tasks.map((task) => JSON.stringify({
    prompt: "prompt" in task ? task.prompt : "",
    visual: "visual" in task ? task.visual : null,
    answer: "answer" in task ? task.answer : null,
  })));
  if (signatures.size !== 15) failures.push(`${label} contains duplicate generated question signatures.`);

  for (let lesson = 0; lesson < 3; lesson += 1) {
    if (form.tasks.slice(lesson * 5, lesson * 5 + 5).length !== 5) {
      failures.push(`${label} lesson ${lesson + 1} does not contribute five questions.`);
    }
  }
}

// L4-CH-04: in Levels 3, 5 and 6 the answer slots never follow one cycle of 2, 3 or 4 slots for six
// questions or more (Level 6 Week 2 once ran 3rd, 4th, 2nd, 1st for ten questions). A quiz form is the
// same on every attempt, so checking each form covers every attempt.
for (const form of CHANCE_HOLLOW_WEEKLY_QUIZ_FORMS) {
  if (form.level === 4) continue;
  const slots = form.tasks.map((task) => (task.kind === "chanceQuizQuestion" ? task.options.indexOf(task.answer) : -1));
  const run = longestSlotCycleRun(slots);
  if (run.length >= MAX_SLOT_CYCLE_RUN) {
    failures.push(`Level ${form.level} Week ${form.week} answers follow a ${run.period}-slot cycle for ${run.length} questions (Q${run.start + 1}-Q${run.start + run.length}): ${slots.map((slot) => slot + 1).join(",")}.`);
  }
}
// The cycle rule itself: a 4-slot cycle of six is caught, five is allowed.
if (longestSlotCycleRun([2, 3, 1, 0, 2, 3]).length !== 6 || longestSlotCycleRun([2, 3, 1, 0, 2, 1]).length !== 5) {
  failures.push("longestSlotCycleRun does not measure a repeating slot cycle.");
}

const level5Week1 = getChanceHollowWeeklyQuizTasks(5, 1)!;
for (const [index, task] of level5Week1.slice(0, 5).entries()) {
  if (task.kind !== "chanceQuizQuestion" || task.visual?.type !== "bag") {
    failures.push(`Level 5 Week 1 question ${index + 1} does not show its bag.`);
    continue;
  }
  // The prompt names only what is recorded: the answer is counted from the bag, never stated.
  const expected = /each counter is recorded separately/.test(task.prompt) ? task.visual.counters.length : new Set(task.visual.counters).size;
  if (task.answer !== `${expected} outcomes` || /\d/.test(task.prompt)) {
    failures.push(`Level 5 Week 1 question ${index + 1} states its count or marks "${task.answer}" for ${expected} outcomes.`);
  }
}
if (new Set(level5Week1.slice(0, 5).map((task) => ("answer" in task ? task.answer : ""))).size < 4) failures.push("Level 5 Week 1 Lesson 1 questions repeat the same answer.");

const level5Week2 = getChanceHollowWeeklyQuizTasks(5, 2)!;
for (const [index, task] of level5Week2.slice(0, 5).entries()) {
  if (task.kind !== "chanceQuizQuestion" || !task.visual) {
    failures.push(`Level 5 Week 2 question ${index + 1} is missing its equal-chance picture.`);
    continue;
  }
  const items = task.visual.type === "spinner" ? task.visual.wedges : task.visual.type === "bag" ? task.visual.counters : null;
  if (!items) continue;
  const counts = new Map<string, number>();
  items.forEach((colour) => counts.set(colour, (counts.get(colour) ?? 0) + 1));
  if (counts.size !== 2 || new Set(counts.values()).size !== 1) {
    failures.push(`Level 5 Week 2 question ${index + 1} claims equal chances but shows unequal counts.`);
  }
}
// Lessons 1 and 3 each have their own questions: no answer repeats inside a lesson block, and
// Lesson 3 never reuses Lesson 2's spinners.
for (const [lesson, block] of [[1, level5Week2.slice(0, 5)], [3, level5Week2.slice(10, 15)]] as const) {
  if (new Set(block.map((task) => ("answer" in task ? task.answer : ""))).size !== 5) failures.push(`Level 5 Week 2 Lesson ${lesson} repeats an answer.`);
}
const lesson2Spinners = new Set(level5Week2.slice(5, 10).map((task) => JSON.stringify("visual" in task ? task.visual : null)));
if (level5Week2.slice(10, 15).some((task) => lesson2Spinners.has(JSON.stringify("visual" in task ? task.visual : null)))) {
  failures.push("Level 5 Week 2 Lesson 3 reuses a Lesson 2 spinner.");
}

// Week 3: the dice grid never lights up the answer, and every Lesson 3 question has exactly one fair repair.
const level5Week3 = getChanceHollowWeeklyQuizTasks(5, 3)!;
if (level5Week3.some((task) => task.kind === "chanceQuizQuestion" && task.visual?.type === "diceGrid" && task.visual.highlight !== -1)) {
  failures.push("Level 5 Week 3 highlights dice-grid cells, which shows the answer.");
}
const DIFFERENCE_PAIRS = [6, 10, 8, 6, 4, 2];
const pairs = (list: string) => list.split(" or ").reduce((sum, d) => sum + DIFFERENCE_PAIRS[Number(d)]!, 0);
const repairOptions = new Set<string>();
for (const [index, task] of level5Week3.slice(10, 15).entries()) {
  if (task.kind !== "chanceQuizQuestion") continue;
  const fair = task.options.filter((option) => {
    const match = /^Racer A: differences? ([\d or]+); Racer B: differences? ([\d or]+)$/.exec(option);
    return match ? pairs(match[1]!) === pairs(match[2]!) : false;
  });
  if (fair.length !== 1 || fair[0] !== task.answer) failures.push(`Level 5 Week 3 question ${11 + index} has ${fair.length} fair repairs, or marks the wrong one.`);
  task.options.forEach((option) => repairOptions.add(option));
}
if (repairOptions.size !== 20) failures.push("Level 5 Week 3 Lesson 3 reuses repair options between questions.");

const level5Week4 = getChanceHollowWeeklyQuizTasks(5, 4)!;
const level5Week4Comparisons = level5Week4.slice(10, 15);
if (level5Week4Comparisons.some((task) => task.kind !== "chanceQuizQuestion" || task.visual?.type !== "frequency" || task.visual.totalLabel !== "30 trials per run")) {
  failures.push("Level 5 Week 4 run-comparison questions do not show both 30-trial runs clearly.");
}
const week4Charts = level5Week4.map((task) => JSON.stringify("visual" in task ? task.visual : null));
if (new Set(week4Charts).size !== 15) failures.push("Level 5 Week 4 shows the same chart more than once.");

const level6Week1 = getChanceHollowWeeklyQuizTasks(6, 1)!;
// The scale prints its marker ("25%") and bolds the chance word, giving the answer; a spinner shows the chance instead.
if (level6Week1.some((task) => task.kind !== "chanceQuizQuestion" || task.visual?.type !== "spinner")) {
  failures.push("Level 6 Week 1 questions do not show the probability as a spinner.");
}

const level6Week5Debuggers = getChanceHollowWeeklyQuizTasks(6, 5)!.slice(5, 10);
// Each debugging question names its own fault, and its answer is the matching fix.
const LEVEL6_FAULT_FIXES: Array<[RegExp, string]> = [
  [/removes a winning part/, "Restore every spinner part"],
  [/different sizes/, "Make every spinner part the same size"],
  [/records only the wins/, "Record the result of every trial"],
  [/stops the moment/, "Run the planned number of trials"],
  [/adds a winning part/, "Keep the spinner the same for every trial"],
];
if (level6Week5Debuggers.some((task) => task.kind !== "chanceQuizQuestion" || !LEVEL6_FAULT_FIXES.some(([fault, fix]) => fault.test(task.prompt) && task.answer.includes(fix))) || new Set(level6Week5Debuggers.map((task) => (task.kind === "chanceQuizQuestion" ? task.prompt : ""))).size !== level6Week5Debuggers.length) {
  failures.push("Level 6 Week 5 debugging questions do not each describe a different simulation fault and its repair.");
}

const programSource = readFileSync(join(process.cwd(), "app/program/page.tsx"), "utf8");
const routeSource = readFileSync(join(process.cwd(), "app/chance-hollow/quiz/[level]/[week]/page.tsx"), "utf8");
const quizSource = readFileSync(join(process.cwd(), "components/starpath/StarpathVoyageQuiz.tsx"), "utf8");
const registrySource = readFileSync(join(process.cwd(), "lib/realms/realm-registry.ts"), "utf8");

if (programSource.includes("Coming soon: this will check all three Chance Hollow lessons.")) {
  failures.push("Chance Hollow still exposes the old Coming Soon quiz placeholder.");
}
if (!programSource.includes("if (weekNum === lastWeek)") || !programSource.includes('title: "Post-Test"')) {
  failures.push("Chance Hollow Week 6 does not replace the weekly quiz with the post-test.");
}
if (!programSource.includes("/chance-hollow/quiz/${encodeURIComponent(curriculumYear)}/${weekNum}")) {
  failures.push("The Chance Hollow demo card does not route to the dedicated weekly quiz.");
}
if (!routeSource.includes('realmId="chance"') || !routeSource.includes('realm="chance"')) {
  failures.push("The Chance Hollow quiz route is not protected and themed as the chance realm.");
}
if (!quizSource.includes('isChance ? "Probability"') || !quizSource.includes("realm as StudentProgressRealmId")) {
  failures.push("Chance Hollow quiz evidence is not wired to Probability replay and realm persistence.");
}
if (!/chance:\s*\{[\s\S]*?hasWeeklyQuiz:\s*true/.test(registrySource)) {
  failures.push("The realm registry does not advertise Chance Hollow weekly quiz support.");
}

// Level 6 Week 5 "Which simulator models a w/t event?": the scale shows no percent marker (LATER-026), so turning
// the fraction into a percent stays the child's work.
for (const task of (getChanceHollowWeeklyQuizTasks(6, 5) ?? []).slice(0, 5)) {
  const visual = (task as { visual?: { type?: string; value?: number } }).visual;
  if (visual?.type === "scale" && visual.value !== undefined) failures.push(`Level 6 Week 5 shows the chance as a percent on the scale: ${(task as { prompt: string }).prompt}`);
}
// Level 3 chance words must match the spinner: never exactly half, 8 of 8 is certain, 0 of 8 impossible.
for (const task of getChanceHollowWeeklyQuizTasks(3, 1) ?? []) {
  if (task.kind !== "chanceQuizQuestion") continue;
  const parts = /(\d+) of 8 equal spinner parts/.exec(task.prompt);
  if (!parts) continue;
  const purple = Number(parts[1]);
  const word = purple === 8 ? "Certain" : purple === 0 ? "Impossible" : purple > 4 ? "Likely" : purple < 4 ? "Unlikely" : "Even chance";
  if (word === "Even chance" || !task.answer.startsWith(word)) failures.push(`Level 3 Week 1 marks "${task.answer}" for ${purple} of 8 purple parts.`);
}
// Level 3 Week 2 uses the Week 1 chance words only, so "Possible" cannot compete with "Unlikely".
for (const task of getChanceHollowWeeklyQuizTasks(3, 2) ?? []) {
  if (task.kind === "chanceQuizQuestion" && task.options.includes("Possible")) failures.push(`Level 3 Week 2 offers "Possible" beside other true words: ${task.prompt}`);
}
// The question's read-aloud lists the choices in the order they are shown (the choices are
// reordered so the answer is not usually first; the read-aloud once kept the written order).
for (const level of [3, 4, 5, 6] as const) for (let week = 1; week <= 5; week += 1) {
  for (const task of getChanceHollowWeeklyQuizTasks(level, week) ?? []) {
    if (task.kind !== "chanceQuizQuestion") continue;
    // Choices that are lists ("red, blue, green") are read one by one as "Option 1: …. Option 2: …." so they do not run together.
    const speak = task.speakText ?? "";
    const numbered = [...speak.matchAll(/Option \d+: (.*?)\.(?= Option \d+:|$)/g)].map((match) => match[1]);
    const read = numbered.length ? numbered.join(" | ") : /Options: (.*)\.$/.exec(speak)?.[1];
    const shown = task.options.join(numbered.length ? " | " : ", ");
    if (read !== shown) failures.push(`Level ${level} Week ${week} reads the choices as "${read}" but shows "${shown}": ${task.prompt}`);
    if (!numbered.length && task.options.some((option) => option.includes(","))) failures.push(`Level ${level} Week ${week} runs list choices together when read aloud: ${task.prompt}`);
    // LATER-121: choices that are all counts of one thing read smallest to largest.
    const counts = task.options.map((option) => /^(\d+)( [a-z]+)?$/.exec(option));
    if (counts.every(Boolean) && new Set(counts.map((match) => match![2] ?? "")).size === 1 && counts.some((match, i) => i > 0 && Number(match![1]) < Number(counts[i - 1]![1]))) failures.push(`Level ${level} Week ${week} shows count choices out of order (${task.options.join(", ")}): ${task.prompt}`);
  }
}

if (failures.length) {
  console.error("Chance Hollow weekly quiz audit failed:\n" + failures.map((failure) => `- ${failure}`).join("\n"));
  process.exit(1);
}

console.log("Chance Hollow weekly quiz audit passed: 20 forms, 300 safe questions across Weeks 1-5; Week 6 ends with the post-test.");
