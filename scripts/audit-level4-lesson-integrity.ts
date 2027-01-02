import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getY4MeasurelandsLessonQuizContribution, resetY4MeasurelandsLessonSessionState, resolveY4MeasurelandsLessonTask } from "@/data/activities/year4Measurelands/registry";
import { getPatternPeaksWeeklyQuizTasks } from "@/data/activities/patternPeaks/weeklyQuizBank";
import { getStatisticaWeeklyQuizTasks } from "@/data/activities/statistica/weeklyQuizBank";
import { getChanceHollowWeeklyQuizTasks } from "@/data/activities/chanceHollow/weeklyQuizBank";
import { getStatisticaLevel4TaskSet, STATISTICA_LEVEL4_LESSON_IDS } from "@/data/activities/statistica/level4";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildYear4NumberNexusWeeklyQuiz } from "@/data/quizzes/year4NumberNexus";
import { generateQuestion } from "@/data/activities/year2/lessonEngine";
import { YEAR4_PROGRAM } from "@/data/programs/year4";
import { missingCorrect } from "./test-support/answer-key-checks";
import { getPracticeTaskCorrectAnswer } from "@/lib/practice-task-answer";
import { buildLevelFourWeek1VoyageQuiz, buildLevelFourWeek3VoyageQuiz } from "@/data/activities/starpath/level4/compositeQuizzes";
import { L4_FIGURES, L4_QUIZ_FIGURES } from "@/data/activities/starpath/level4/composite-figures";
import { LEVEL_FOUR_LESSON_CONTENT } from "@/data/activities/starpath/level4";
import { buildLevelFourWeek6VoyageQuiz, buildLevelFourWeek7VoyageQuiz } from "@/data/activities/starpath/level4/symmetryQuizzes";
import { buildLevelFourVoyageQuiz } from "@/data/activities/starpath/level4/attemptQuizzes";
import { quizQuestionKey } from "@/lib/weekly-quiz-contract";
import { generateY4MeasurelandsWeek5Lesson1Task, resetY4MeasurelandsWeek5Lesson1TaskSessionState } from "@/data/activities/year4Measurelands/week5Lesson1";
import { pickLessonTask, rememberLessonTask } from "@/lib/lesson-task-repeats";
import { halvesAsDecimal, typedQuantityMatches } from "@/lib/typed-answers";
import { displayChoiceTask } from "@/data/activities/statistica/level4";

// Level 4 lesson and weekly-quiz integrity, many draws each. Guards faults found in the
// December 2026 Level 4 audit: a Professor Gauge claim that equals the true reading
// (feedback then read "it's 250 mL, not 250 mL") or whose choices gave the numbers away, weekly quizzes that repeat
// a question, Pattern Peaks quiz answers that climbed by exactly one each question, and a
// worked card that showed the asked fact with its answer; Statistica quizzes whose every
// variation question was answered "Group B has more variation"; Number quiz lessons whose
// five answers were all the same ("Yes", $25 remaining, 1/2); a Week 12 sticker story that
// started with six-digit numbers ("Mia had 525761 stickers"); Statistica lessons whose first
// practice question repeated the teaching question; Week 3 parity-rule questions whose hint
// stated the rule being tested, that asked a typed "Which product will be odd?" with no
// choices shown, and that only ever asked three fixed questions; a missing digit shown as
// "= 47?", which reads as a question; Chance quizzes that asked about red on a purple and
// blue spinner, and lessons whose five answers were all the same beside joke distractors.
const RUNS = 200;

const shown = (task: PracticeTask) => {
  const { feedback: _feedback, speakText: _speak, ...rest } = task as PracticeTask & { feedback?: unknown; speakText?: unknown };
  const options = "options" in rest && Array.isArray(rest.options) ? [...rest.options].map(String).sort() : undefined;
  return JSON.stringify({ ...rest, options });
};

// Measurelands: Professor Gauge's jug claim is always a misreading.
for (let run = 0; run < RUNS; run += 1) {
  resetY4MeasurelandsLessonSessionState();
  for (let i = 0; i < 12; i += 1) {
    const task = resolveY4MeasurelandsLessonTask("y4-measurement-w2-l2", "medium") as PracticeTask & { statement?: string; jug?: { value: number; unit: string } };
    if (task.kind !== "capacity" || !task.statement || !task.jug) continue;
    const claim = Number(/read ([\d.]+)/.exec(task.statement)?.[1]);
    assert.notEqual(claim, task.jug.value, `Jug claim equals the true reading: ${task.statement}`);
  }
}

// Measurelands "Is Professor Gauge correct?": the choices carry no numbers, his claim is a real slip
// when he is wrong, and he is right about as often as he is wrong.
{
  const verdicts = { right: 0, wrong: 0 };
  for (let run = 0; run < RUNS; run += 1) {
    resetY4MeasurelandsLessonSessionState();
    const tasks = [...Array.from({ length: 12 }, () => resolveY4MeasurelandsLessonTask("y4-measurement-w1-l1", "medium")), ...getY4MeasurelandsLessonQuizContribution("y4-measurement-w1-l1")];
    for (const task of tasks) {
      if (task?.kind !== "rulerMeasure" || task.badgeLabel !== "Spot the Accurate Measurement") continue;
      const options = task.detectiveOptions ?? [];
      assert.deepEqual([...options].sort(), ["No, he is wrong", "Yes, he is correct"], `Gauge: choices ${options}`);
      const length = task.object?.lengthCm;
      const isRight = task.displayedMeasurement === length;
      assert.equal(task.correctDetectiveAnswer, isRight ? "Yes, he is correct" : "No, he is wrong", `Gauge: claim ${task.displayedMeasurement} for ${length} cm is marked ${task.correctDetectiveAnswer}`);
      verdicts[isRight ? "right" : "wrong"] += 1;
    }
  }
  const total = verdicts.right + verdicts.wrong;
  assert(total > 100 && verdicts.right / total > 0.3 && verdicts.wrong / total > 0.3, `Gauge: right/wrong ${verdicts.right}/${verdicts.wrong}`);
}

// Measurelands weekly quizzes: no question appears twice in one quiz.
for (let run = 0; run < RUNS; run += 1) {
  for (let week = 1; week <= 8; week += 1) {
    const quiz = [1, 2, 3].flatMap((lesson) => getY4MeasurelandsLessonQuizContribution(`y4-measurement-w${week}-l${lesson}`));
    const seen = new Set<string>();
    for (const task of quiz) {
      const key = shown(task);
      assert(!seen.has(key), `Level 4 Measurement Week ${week} quiz repeats a question: ${"prompt" in task ? task.prompt : task.kind}`);
      seen.add(key);
    }
  }
}

// Pattern Peaks weekly quizzes: fifteen different questions, answers that do not simply count
// up, and no card that already shows the asked fact with its result.
for (let week = 1; week <= 7; week += 1) {
  const quiz = getPatternPeaksWeeklyQuizTasks(4, week)!;
  const questions = quiz.map((task) => (task.kind === "patternPeaksQuestion" ? task.question : null));
  assert.equal(new Set(questions.map((question) => JSON.stringify(question))).size, 15, `Pattern Peaks Level 4 Week ${week} quiz repeats a question`);
  const answers = questions.map((question) => Number(question?.answer));
  assert(!answers.slice(1).every((answer, index) => answer - answers[index]! === 1), `Pattern Peaks Level 4 Week ${week} quiz answers count up by one`);
  for (const question of questions) {
    const visual = question?.visual as { type?: string; cards?: Array<{ tokens: string[]; result?: string }> } | undefined;
    if (visual?.type !== "expression_flow" || !visual.cards) continue;
    const asked = visual.cards.find((card) => card.result === "?");
    const shownFacts = visual.cards.filter((card) => card !== asked && card.result !== undefined).map((card) => card.tokens.join(" "));
    assert(!asked || !shownFacts.includes(asked.tokens.join(" ")), `Pattern Peaks Level 4 Week ${week} card shows the asked fact ${asked?.tokens.join(" ")} with its answer`);
  }
}

// Statistica weekly quizzes: fifteen different questions, and choice answers that vary.
for (let week = 1; week <= 5; week += 1) {
  const quiz = getStatisticaWeeklyQuizTasks(4, week)!;
  assert.equal(new Set(quiz.map((task) => JSON.stringify({ ...task, target: 0 }))).size, 15, `Statistica Level 4 Week ${week} quiz repeats a question`);
  const chosen = quiz.flatMap((task) => {
    const options = "options" in task && Array.isArray(task.options) ? (task.options as Array<{ id: string; label: string }>) : [];
    const correct = "correctOptionIds" in task ? task.correctOptionIds?.[0] : undefined;
    return options.filter((option) => option.id === correct).map((option) => option.label);
  });
  assert(new Set(chosen).size > chosen.length / 2, `Statistica Level 4 Week ${week} quiz answers repeat: ${chosen.join(" | ")}`);
}

// Number weekly quizzes: no repeated prompt, and no lesson whose five answers are all the same.
for (let week = 1; week <= 12; week += 1) {
  const quiz = buildYear4NumberNexusWeeklyQuiz(week);
  assert.equal(new Set(quiz.map((item) => JSON.stringify([item.prompt, item.options]))).size, 15, `Number Level 4 Week ${week} quiz repeats a question`);
  for (const lesson of [1, 2, 3]) {
    const answers = quiz.filter((item) => item.lessonTag === lesson).map((item) => item.correctValue ?? item.options?.[item.correctIndex ?? -1]);
    assert(new Set(answers).size > 1, `Number Level 4 Week ${week} Lesson ${lesson} quiz answers are all ${answers[0]}`);
  }
}

// Number Week 12 Lesson 2: two-step stories with Year 4 numbers (a 4-digit start, 3-digit changes) and
// different people and settings; the answer is one of the choices and is never the starting number.
const modelLesson = YEAR4_PROGRAM[11]!.lessons[1]!;
const twoStepStories = new Set<string>();
for (let run = 0; run < RUNS; run += 1) {
  const twoStepActivity = (modelLesson.activities ?? []).find((activity) => activity.config?.mode === "two_step_add_sub")!;
  const question = generateQuestion(4, modelLesson, twoStepActivity) as { prompt?: string; answer?: number; options?: number[] };
  // Numbers are written with a comma (4,781), as the rest of Level 4 writes them.
  const numbers = (question.prompt ?? "").match(/\d{1,3}(?:,\d{3})*/g)?.map((value) => Number(value.replace(/,/g, ""))) ?? [];
  assert(!/\d{4}/.test(question.prompt ?? ""), `Week 12 two-step story writes a number without its comma: ${question.prompt}`);
  const [start = NaN, ...changes] = numbers;
  assert(start >= 1000 && start <= 9999 && changes.length >= 2 && changes.every((value) => value >= 100 && value <= 999), `Week 12 two-step story is not Year 4 sized: ${question.prompt}`);
  assert(question.options?.includes(question.answer!) && question.answer !== start, `Week 12 two-step story answer is wrong: ${question.prompt}`);
  twoStepStories.add((question.prompt ?? "").replace(/\d+/g, "#"));
}
assert(twoStepStories.size >= 5, `Week 12 Lesson 2 tells only ${twoStepStories.size} stories.`);

// Number Week 4 Lesson 1 "After multiplying by 10, 100 or 1000": every wrong choice is a
// place-value slip (one place too far or too few, the wrong way, or the factor written on the
// end), never the starting number or base + factor.
// Number Week 5 Lessons 2–3 (partition and compensate, efficient strategies) use Year 4 numbers:
// a 3-digit number with a 2-digit one that is not a multiple of ten, and "inverse addition"
// subtracts a number just below a hundred. They once served 28 + 10, 21 + 16 and 8809 − 3.
for (const lesson of YEAR4_PROGRAM[4]!.lessons.slice(1)) {
  for (const activity of lesson.activities ?? []) {
    for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(4, lesson, activity) as { prompt?: string };
      const sum = /^Solve (\d+) ([+-]) (\d+)\.$/.exec(question.prompt ?? "");
      if (!sum) continue;
      const [big, small] = [Number(sum[1]), Number(sum[3])];
      if (activity.config?.mode === "fact_strategy") assert(big >= 100 && small >= 97 && (small + 3) % 100 <= 2, `${lesson.id}: "${question.prompt}" does not subtract a number just below a hundred`);
      else assert(big >= 100 && small >= 11 && small <= 99 && small % 10 !== 0, `${lesson.id}: "${question.prompt}" is too easy for the Year 4 strategy`);
    }
  }
}

const shiftLesson = YEAR4_PROGRAM[3]!.lessons[0]!;
const shiftActivity = (shiftLesson.activities ?? []).find((activity) => activity.config?.mode === "multiply_by_powers_shift")!;
for (let run = 0; run < RUNS; run += 1) {
  const question = generateQuestion(4, shiftLesson, shiftActivity) as { prompt?: string; options?: string[]; answer?: string };
  const [, factorText, baseText] = /multiplying by (\d+), ([\d,]+) becomes/.exec(question.prompt ?? "") ?? [];
  const [factor, base] = [Number(factorText), Number(String(baseText).replace(/,/g, ""))];
  const value = (option: string) => Number(option.replace(/,/g, ""));
  const answer = base * factor;
  assert.equal(value(question.answer ?? ""), answer, `Shift: ${question.prompt} answer ${question.answer}`);
  const slips = new Set([answer * 10, answer / 10, base / factor, Number(`${base}${factor}`)]);
  const options = question.options ?? [];
  assert.equal(new Set(options).size, 4, `Shift: ${question.prompt} needs four different choices, got ${options.join(" / ")}`);
  for (const option of options.filter((option) => value(option) !== answer)) {
    assert(slips.has(value(option)) && value(option) !== base, `Shift: ${question.prompt} offers ${option}, which is not a place-value slip`);
  }
}

// Statistica lessons: no practice question repeats the teaching question.
const lessonCtx = { secondsLeft: 300, totalSeconds: 300, elapsedSeconds: 0, difficulty: "medium" as const };
for (const lessonId of STATISTICA_LEVEL4_LESSON_IDS) {
  const set = getStatisticaLevel4TaskSet(lessonId)!;
  const teach = JSON.stringify({ ...set.teaching(lessonCtx), target: 0 });
  for (let i = 0; i < 4; i += 1) set.activities.forEach((activity, index) => {
    assert.notEqual(JSON.stringify({ ...activity(lessonCtx), target: 0 }), teach, `${lessonId} activity ${index + 1} repeats the teaching question`);
  });
}

// Number Week 3 Lessons 2-3: parity-rule questions vary, typed ones are answerable, hints do not tell.
for (const lessonIndex of [1, 2]) {
  const lesson = YEAR4_PROGRAM[2]!.lessons[lessonIndex]!;
  for (const activity of (lesson.activities ?? []).slice(1)) {
    const seen = new Set<string>();
    for (let run = 0; run < RUNS; run += 1) {
      const question = generateQuestion(4, lesson, activity) as { kind: string; prompt: string; answer: string; helper?: string };
      seen.add(question.prompt);
      if (question.kind === "typed_response") assert(["odd", "even", "true", "false"].includes(question.answer), `${lesson.id} typed answer cannot be typed from the prompt: ${question.prompt}`);
      assert(!/(odd|even) [+×] (odd|even) = /i.test(question.helper ?? ""), `${lesson.id} hint states the rule: ${question.helper}`);
    }
    assert(seen.size > 20, `${lesson.id} ${activity.activityType} asks only ${seen.size} different questions`);
  }
}

// Number Week 5 Lesson 1: the missing digit is a box, exactly one per equation.
const writtenLesson = YEAR4_PROGRAM[4]!.lessons[0]!;
const missingDigitActivity = (writtenLesson.activities ?? []).find((activity) => activity.config?.mode === "column_add_sub_missing")!;
for (let run = 0; run < RUNS; run += 1) {
  const question = generateQuestion(4, writtenLesson, missingDigitActivity) as { prompt: string };
  const result = question.prompt.split("=")[1] ?? "";
  assert(!result.includes("?") && result.split("□").length === 2, `Missing digit is not one clear box: ${question.prompt}`);
}

// Number lessons: no choice has the same value as the keyed answer, worked out exactly ("count by
// 1/2: 1/2, __" offered 1 and 2/2 and marked 2/2 wrong), and the fraction count's choices are all
// different values.
const fractionValue = (text: string) => {
  const match = /^(?:(\d+) )?(\d+)(?:\/(\d+))?$/.exec(text.trim());
  if (!match || (match[1] && !match[3])) return undefined;
  const denominator = Number(match[3] ?? "1");
  const numerator = Number(match[1] ?? "0") * denominator + Number(match[2]!);
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(numerator, denominator) || 1;
  return `${numerator / divisor}/${denominator / divisor}`;
};
for (const week of YEAR4_PROGRAM) for (const lesson of week.lessons) for (const activity of lesson.activities ?? []) {
  if (activity.activityType !== "multiple_choice") continue;
  for (let run = 0; run < RUNS; run += 1) {
    const question = generateQuestion(4, lesson, activity) as { prompt: string; options?: unknown[]; answer?: unknown };
    const options = (question.options ?? []).map(String);
    const answer = fractionValue(String(question.answer ?? ""));
    if (!answer) continue;
    const twins = options.filter((option) => option !== String(question.answer) && fractionValue(option) === answer);
    assert.deepEqual(twins, [], `${lesson.id} "${question.prompt}": ${twins.join(", ")} is the same value as the answer ${question.answer} but marked wrong`);
    if (activity.config?.mode === "skip_count_fraction") {
      const values = options.map(fractionValue);
      assert.equal(new Set(values).size, options.length, `${lesson.id} "${question.prompt}": two of ${options.join(", ")} are the same value`);
    }
  }
}

// Chance weekly quizzes: colours named match the spinner, and every lesson's answers vary.
const COLOUR_HEX: Record<string, string> = { red: "#e5484d", blue: "#3b82f6", purple: "#a855f7" };
for (let week = 1; week <= 5; week += 1) {
  const quiz = getChanceHollowWeeklyQuizTasks(4, week)!;
  quiz.forEach((task) => {
    if (task.kind !== "chanceQuizQuestion" || task.visual?.type !== "spinner") return;
    const wedges = task.visual.wedges;
    for (const [name, hex] of Object.entries(COLOUR_HEX)) {
      if (new RegExp(`\\b${name}\\b`, "i").test(`${task.prompt} ${task.answer}`)) assert(wedges.includes(hex), `Chance Level 4 Week ${week}: "${task.prompt}" names ${name} but the spinner has none`);
    }
  });
  for (let lesson = 0; lesson < 3; lesson += 1) {
    const answers = quiz.slice(lesson * 5, lesson * 5 + 5).map((task) => (task.kind === "chanceQuizQuestion" ? task.answer : ""));
    assert(new Set(answers).size > 1, `Chance Level 4 Week ${week} Lesson ${lesson + 1} quiz answers are all "${answers[0]}"`);
  }
  // No lesson asks the same question twice (only the place name and option order differ).
  for (let lesson = 0; lesson < 3; lesson += 1) {
    const keys = quiz.slice(lesson * 5, lesson * 5 + 5).map((task) => (task.kind === "chanceQuizQuestion" ? JSON.stringify([task.prompt.replace(/^At the [^,]+, /, ""), [...task.options].sort(), task.answer, task.visual]) : ""));
    assert.equal(new Set(keys).size, 5, `Chance Level 4 Week ${week} Lesson ${lesson + 1} quiz repeats a question`);
  }
}

// Measurelands: every choice shows the correct answer. Professor Gauge's thermometer claim used to
// overwrite the last choice, which was sometimes the true reading. The same task is served in Week 3
// Lesson 2, Week 8 Lesson 2 and the Week 3 weekly quiz (built from buildY4MeasurelandsWeek3Lesson2QuizTasks,
// the Lesson 2 quiz contribution checked here).
for (let run = 0; run < RUNS; run += 1) {
  resetY4MeasurelandsLessonSessionState();
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const id = `y4-measurement-w${week}-l${lesson}`;
      const tasks = [...Array.from({ length: 12 }, () => resolveY4MeasurelandsLessonTask(id, "medium")), ...getY4MeasurelandsLessonQuizContribution(id)];
      for (const task of tasks) {
        const missing = missingCorrect(task);
        assert.equal(missing.length, 0, `${id}: the answer ${missing[0]?.correct} is not among the choices ${JSON.stringify(missing[0]?.options)}`);
        // Wording suits 9–10 year olds: no "a right angle is our measuring friend".
        const words = `${(task as { prompt?: string })?.prompt ?? ""} ${(task as { speakText?: string })?.speakText ?? ""}`;
        assert(!/\b(?:our|my|your) (?:\w+ )?friends?\b/i.test(words), `${id}: young wording in "${words}"`);
        // A thermometer the child must read never has a digital display: it would show the answer.
        if (task?.kind === "temperature" && task.scene === "read") assert.notEqual(task.display, "digital", `${id}: a thermometer reading task shows a digital display`);
        // "Which ruler measures it correctly?": exactly one ruler starts at 0 and claims the true length.
        // The ruler laid from 1 cm once claimed the true length too, which a child counting from 1 can defend.
        if (task?.kind === "rulerMeasure" && task.scene === "whichRuler") {
          const length = task.object?.lengthCm;
          const right = (task.rulerOptions ?? []).filter((option) => option.claim === length);
          assert.equal(right.length, 1, `${id}: ${right.length} rulers claim the true ${length} cm: ${JSON.stringify(task.rulerOptions)}`);
          assert(right[0]!.correct && right[0]!.startCm === 0, `${id}: the ruler keyed correct is not the one at 0 claiming ${length} cm`);
          // The wrong-answer sheet names the right ruler by its reading.
          assert.equal(getPracticeTaskCorrectAnswer(task), `The ruler that reads ${length} cm`, `${id}: the "Which ruler" sheet does not name the right ruler`);
        }
        // Ordering cards never start in order (shortest → longest or the reverse), which gives the answer away.
        if (task?.kind === "rulerMeasure" && task.scene === "order") {
          const lengths = (task.orderObjects ?? []).map((object) => object.lengthCm);
          const ascending = lengths.every((value, i) => i === 0 || lengths[i - 1]! < value);
          const descending = lengths.every((value, i) => i === 0 || lengths[i - 1]! > value);
          assert(!ascending && !descending, `${id}: the order cards start sorted: ${lengths.join(", ")}`);
        }
        // "Which object is longer?" draws both real pictures on two rulers on one iPad screen: only long, thin
        // objects, so neither picture is squashed and the ruler numbers stay readable.
        if (task?.kind === "rulerMeasure" && task.scene === "compare" && task.precision && !task.differenceOptions?.length) {
          for (const object of task.compareObjects ?? []) assert(!["leaf", "feather", "toy car", "scissors"].includes(object.label), `${id}: "Which object is longer?" draws a wide ${object.label}`);
        }
        // Weather days: a snowflake or blazing sun would answer "jumper" or "swimming" without the thermometer.
        if (task?.kind === "temperature" && task.scene === "compare") {
          for (const item of task.items ?? []) {
            assert(!item.emoji || !/❄|☀|🌤|🌧|🔥|🧊/u.test(item.emoji), `${id}: ${item.label} ${item.value}°C shows a temperature-telling ${item.emoji}`);
          }
        }
      }
    }
  }
}

// Starpath composite builds. Each brief claim ("4 straight sides, all the same length") is true of the part
// as drawn: a "square" is drawn with equal sides and a "rectangle" with unequal ones (a 56 × 50 robot head
// was briefed as all the same length). Every "from the brief" build shows its brief; in a weekly quiz it is
// worked from the brief alone: no socket outlined, the object shown only as one outline round every part,
// each numbered position inside its own part, clear of smaller parts and far enough from the others that
// no number covers another. "Which one is complete?" is not always the same sentence, never reads "the
// wheel 3", and its sheet names the build that is missing a part.
{
  type CompositeTask = Extract<PracticeTask, { kind: "starpathComposite" }>;
  type Part = NonNullable<CompositeTask["figure"]>["parts"][number];
  /** A number from a part's drawing: its rect's width, its circle's r. */
  const attr = (part: Part, name: string) => Number(new RegExp(`\\b${name}="(-?[\\d.]+)"`).exec(part.solid)?.[1]);
  const drawn = (part: Part) => {
    const value = (name: string) => attr(part, name);
    if (part.solid.startsWith("<rect")) return { kind: "rect", w: value("width"), h: value("height") } as const;
    if (part.solid.startsWith("<circle")) return { kind: "circle", r: value("r") } as const;
    return { kind: "path", corners: (/\bd="([^"]+)"/.exec(part.solid)?.[1].match(/-?[\d.]+ -?[\d.]+/g) ?? []).length } as const;
  };
  /** A rectangle reads as "2 long and 2 short" only when its long side is clearly longer (a 68 × 72 cat body is not). */
  const clearlyLong = (w: number, h: number) => Math.max(w, h) / Math.min(w, h) >= 1.25;
  /** Whether a brief's words are true of the part as drawn. */
  const claimHolds = (clue: string, part: Part) => {
    const shape = drawn(part);
    if (/all the same length/.test(clue)) return shape.kind === "rect" && shape.w === shape.h;
    if (/2 long and 2 short/.test(clue)) return shape.kind === "rect" && clearlyLong(shape.w, shape.h);
    if (/3 straight sides and 3 corners/.test(clue)) return shape.kind === "path" && shape.corners === 3;
    if (/round, with no corners/.test(clue)) return shape.kind === "circle";
    return false;
  };
  // A part's shape id is what the child is marked against, so it must name the shape as drawn.
  for (const figure of [...L4_FIGURES, ...L4_QUIZ_FIGURES]) {
    for (const part of figure.parts) {
      const shape = drawn(part);
      const truth = shape.kind === "circle" ? "circle" : shape.kind === "path" ? (shape.corners === 3 ? "triangle" : "?") : shape.w === shape.h ? "square" : "rectangle";
      assert.equal(part.shape, truth, `Starpath ${figure.name} ${part.label} is called a ${part.shape} but is drawn as a ${truth}`);
      if (shape.kind === "rect" && part.shape === "rectangle") assert(clearlyLong(shape.w, shape.h), `Starpath ${figure.name} ${part.label} is drawn ${shape.w} × ${shape.h}, too near a square for "2 long and 2 short"`);
    }
  }
  const inBox = (point: { x: number; y: number }, box: Part["hit"]) => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
  const area = (part: Part) => part.hit.w * part.hit.h;
  type Point = [number, number];
  const pairs = (text: string) => (text.match(/-?[\d.]+ -?[\d.]+/g) ?? []).map((pair) => pair.split(" ").map(Number) as Point);
  /** Points on a part as drawn: a box's corners, a triangle's corners, or points round a circle's rim. */
  const drawnPoints = (part: Part): Point[] => {
    const value = (name: string) => attr(part, name);
    if (part.solid.startsWith("<rect")) {
      const [x, y, w, h] = [value("x"), value("y"), value("width"), value("height")];
      return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    }
    if (part.solid.startsWith("<circle")) return Array.from({ length: 8 }, (_, i) => [value("cx") + value("r") * Math.cos((i * Math.PI) / 4), value("cy") + value("r") * Math.sin((i * Math.PI) / 4)] as Point);
    return pairs(/\bd="([^"]+)"/.exec(part.solid)?.[1] ?? "");
  };
  /** Whether every part as drawn lies inside the closed outline (a convex path, either way round). */
  const outlineHolds = (outline: string, parts: Part[]) => {
    const hull = pairs(outline);
    const side = (p: Point, a: Point, b: Point) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    return hull.length >= 3 && parts.flatMap(drawnPoints).every((point) => {
      const signs = hull.map((a, i) => Math.sign(side(point, a, hull[(i + 1) % hull.length]!)));
      return signs.every((sign) => sign >= 0) || signs.every((sign) => sign <= 0);
    });
  };
  const checkBrief = (task: CompositeTask, where: string) => {
    const figure = task.figure!;
    const brief = task.partBrief ?? [];
    assert.deepEqual(brief.map((line) => line.partId), figure.parts.map((part) => part.id), `${where} ${task.prompt}: the brief does not cover every part`);
    for (const line of brief) {
      const part = figure.parts.find((candidate) => candidate.id === line.partId)!;
      assert(!/triangle|square|rectangle|circle/i.test(line.clue), `${where} ${task.prompt}: the clue for ${part.label} names a shape: "${line.clue}"`);
      assert(claimHolds(line.clue, part), `${where} ${task.prompt}: "${part.label}: ${line.clue}" is not true of the part as drawn (${JSON.stringify(drawn(part))})`);
      assert(inBox(line.at, part.hit), `${where} ${task.prompt}: the number for ${part.label} is outside it`);
      const smaller = figure.parts.find((other) => other !== part && area(other) < area(part) && inBox(line.at, other.hit));
      assert(!smaller, `${where} ${task.prompt}: the number for ${part.label} sits on the ${smaller?.label}`);
    }
    // 36 viewBox units is at least 32 px on the iPad stage (no figure is wider than 235 units), so the 28 px numbers never touch.
    for (const [i, first] of brief.entries()) for (const second of brief.slice(i + 1)) {
      assert(Math.hypot(first.at.x - second.at.x, first.at.y - second.at.y) >= 36, `${where} ${task.prompt}: numbers ${first.partId} and ${second.partId} touch`);
    }
    assert(figure.viewBox.split(" ").map(Number).slice(2).every((size) => size <= 235), `${where} ${task.prompt}: the figure is too big for its numbers to stay apart`);
  };
  const quizzes = { 1: buildLevelFourWeek1VoyageQuiz(), 3: buildLevelFourWeek3VoyageQuiz() };
  for (const [week, quiz] of Object.entries(quizzes)) {
    const builds = quiz.filter((task): task is CompositeTask => task.kind === "starpathComposite" && !!task.partBrief);
    assert(builds.length >= (week === "3" ? 5 : 2), `Starpath Level 4 Week ${week} quiz has only ${builds.length} builds from a brief`);
    for (const task of quiz) {
      if (task.kind !== "starpathComposite" || !task.figure) continue;
      if (/from the brief/.test(task.prompt)) assert(task.partBrief, `Week ${week} quiz: "${task.prompt}" shows no brief`);
      if (!task.partBrief) continue;
      checkBrief(task, `Week ${week} quiz`);
      assert(task.briefOnly && outlineHolds(task.briefOnly.outline, task.figure.parts), `Week ${week} quiz ${task.prompt}: not worked from the brief alone inside one outline of the object`);
    }
  }
  // Lessons may keep the glowing sockets, but "from the brief" always shows the brief.
  for (const [id, content] of Object.entries(LEVEL_FOUR_LESSON_CONTENT)) {
    for (let round = 0; round < 14; round += 1) {
      for (const generator of content.createTaskSet().activities) {
        const task = generator({ round } as never);
        if (task.kind !== "starpathComposite" || !task.figure) continue;
        if (/from the brief/.test(task.prompt)) assert(task.partBrief && !task.briefOnly, `${id}: "${task.prompt}" shows no brief, or hides its sockets in a lesson`);
        if (task.partBrief) checkBrief(task, id);
      }
    }
  }
  const compares = [...Object.values(quizzes).flat(), ...Object.values(LEVEL_FOUR_LESSON_CONTENT).flatMap((content) => Array.from({ length: 14 }, (_, round) => content.createTaskSet().activities.map((generator) => generator({ round } as never))).flat())]
    .filter((task): task is CompositeTask => task.kind === "starpathComposite" && !!task.figureOptions?.length);
  for (const task of compares) {
    const right = task.reasonOptions?.find((option) => option.id === task.correctReasonId)?.label ?? "";
    assert(!/ \d/.test(right) && !/person is missing its/.test(right), `"Which one is complete?": the reason reads "${right}"`);
    const brokenSide = task.figureOptions!.findIndex((option) => option.id !== task.correctOptionId) === 0 ? "left" : "right";
    assert(task.feedback.wrong.startsWith(`The ${brokenSide} `), `"Which one is complete?": the sheet blames the wrong build: "${task.feedback.wrong}"`);
    assert(/^(Left|Right) build, because [a-z]/.test(getPracticeTaskCorrectAnswer(task) ?? ""), `"Which one is complete?": the right answer is not in words: ${getPracticeTaskCorrectAnswer(task)}`);
  }
  const reasons = quizzes[3].flatMap((task) => (task.kind === "starpathComposite" && task.figureOptions?.length ? [task.reasonOptions?.find((option) => option.id === task.correctReasonId)?.label.replace(/\b(an?|the) [a-z -]+\b/g, "") ?? ""] : []));
  assert(new Set(reasons).size > 1, `Starpath Level 4 Week 3 quiz: the right reason is always "${reasons[0]}"`);
}

// Starpath Weeks 1, 3, 6 and 7 (L4-SP-03): a weekly quiz never shows a picture or board its lessons show.
{
  const figureOf = (task: PracticeTask) => (task.kind === "starpathComposite" ? task.figure?.name ?? (task.figureSvg ? "scan" : undefined) : undefined);
  const lessonFigureNames = new Set(L4_FIGURES.map((figure) => figure.name));
  for (const [week, quiz] of [[1, buildLevelFourWeek1VoyageQuiz()], [3, buildLevelFourWeek3VoyageQuiz()]] as const) {
    for (const task of quiz) {
      if (task.kind !== "starpathComposite") continue;
      const svg = task.figureSvg ?? task.figureOptions?.map((option) => option.svg).join("") ?? "";
      const shown = task.figure ? [task.figure.name] : L4_FIGURES.filter((figure) => figure.parts.every((part) => svg.includes(part.solid))).map((figure) => figure.name);
      assert(!shown.some((name) => lessonFigureNames.has(name)), `Starpath Level 4 Week ${week} quiz shows a lesson picture: ${shown.join(", ") || figureOf(task)}`);
    }
  }
  const boardLayout = (task: PracticeTask) => (task.kind === "starpathSymmetry" ? `${task.line ?? task.rotation}|${task.expectedCells.map((cell) => `${cell.r}:${cell.c}`).sort().join(",")}` : "");
  for (const week of [6, 7] as const) {
    const lessonBoards = new Set<string>();
    for (const lessonNumber of [1, 2, 3]) {
      const set = LEVEL_FOUR_LESSON_CONTENT[`y4-space-w${week}-l${lessonNumber}`]!.createTaskSet();
      for (let draw = 0; draw < 30; draw += 1) set.activities.forEach((make) => lessonBoards.add(boardLayout(make({ round: draw } as never))));
    }
    const quiz = week === 6 ? buildLevelFourWeek6VoyageQuiz() : buildLevelFourWeek7VoyageQuiz();
    for (const task of quiz) assert(!lessonBoards.has(boardLayout(task)), `Starpath Level 4 Week ${week} quiz repeats a lesson board: ${"prompt" in task ? task.prompt : boardLayout(task)}`);
  }
}

// Starpath Weeks 1 and 3 (L4-ALL-J01): no quiz builds one picture twice, and the fixed quiz and retakes 1-3 are
// each other's near strangers (retake 2 once repeated 14 of retake 1's 15 questions); the later retakes in the
// turn (4 and 5) share at most 6. Real attempt numbers are random, up to 2,000,000,000.
for (const week of [1, 3]) {
  const attempts = [0, 1, 2, 3, 4, 5, 1_999_999_999].map((attempt) => buildLevelFourVoyageQuiz(week, attempt));
  for (const [attempt, quiz] of attempts.entries()) {
    const built = quiz.flatMap((task) => (task.kind === "starpathComposite" && task.figure ? [task.figure.id] : []));
    assert.equal(new Set(built).size, built.length, `Starpath Level 4 Week ${week} attempt ${attempt} builds a picture twice: ${built.join(", ")}`);
  }
  const keys = attempts.map((quiz) => new Set(quiz.map(quizQuestionKey)));
  for (const [i, first] of keys.entries()) for (const [j, second] of keys.entries()) {
    if (j <= i) continue;
    if (j > 5) continue;
    const shared = [...first].filter((key) => second.has(key)).length;
    assert(shared <= (j <= 3 ? 4 : 6), `Starpath Level 4 Week ${week}: attempts ${i} and ${j} share ${shared} of 15 questions`);
  }
}

// Measurelands Week 5 Lesson 1 (L4-ML-01): "Part Units" reaches the child in the real lesson sequence (it was
// always rerolled away as a repeat of "Count the Squares"), and its area is never a whole number.
{
  let partUnits = 0;
  for (let run = 0; run < 100; run += 1) {
    resetY4MeasurelandsWeek5Lesson1TaskSessionState();
    let recent = { tasks: [] as string[], targets: [] as string[] };
    for (let shownTask = 0; shownTask < 14; shownTask += 1) {
      const task = pickLessonTask((ctx) => generateY4MeasurelandsWeek5Lesson1Task("y4-measurement-w5-l1", ctx.difficulty), { secondsLeft: 500, totalSeconds: 540, elapsedSeconds: 40, difficulty: "easy" }, recent);
      assert(task, "Week 5 Lesson 1 gave no task");
      recent = rememberLessonTask(recent, task);
      if (task.kind !== "area" || !task.halfCells?.length) continue;
      partUnits += 1;
      assert(!Number.isInteger(task.correctNumber) && new Set(task.options).size === task.options?.length, `Part Units: whole-number area or repeated choices (${task.correctNumber}; ${task.options?.join(", ")})`);
    }
  }
  assert(partUnits >= 200, `Part Units was shown only ${partUnits} times in 1,400 lesson tasks`);
  // A half may be typed as a mixed number, or an equal one ("12 2/4"), with or without the unit: "12 1/2" is 12.5;
  // "12 1/3", "121/2" and "25/2" are not.
  for (const [typed, right] of [["12 1/2", true], ["12 1/2 cm2", true], ["12 1/2 cm²", true], ["12 1/2 square cm", true], ["12 2/4", true], ["12 4/8 cm²", true], ["12.5", true], ["12 1/3", false], ["121/2", false], ["25/2", false], ["12 2/4 cm", false], ["12", false]] as const) {
    assert.equal(typedQuantityMatches(halvesAsDecimal(typed), 12.5, "cm²"), right, `Part Units: "${typed}" should be marked ${right ? "right" : "wrong"} for 12.5 cm²`);
  }
}

// Statistica Weeks 4 and 5 (L4-ST-01): a "Which display?" job never names a display or its parts.
for (let round = 0; round < 24; round += 1) {
  const task = displayChoiceTask(round, 1);
  const job = task.kind === "statisticaClassify" ? task.variable ?? "" : "";
  assert(job && !/tally|picture|pictograph|symbol|\bkey\b|graph|column|\blist\b|\bmarks?\b/i.test(job), `"Which display?" job gives a display away: "${job}"`);
}

// Number Nexus (must-fix 3a): the Week 3 odd/even sort, Week 11 algorithm cards and Week 11-12 algorithm builder put
// rule choices, pattern choices and Test algorithm below a 1180 x 820 screen. Level 4 lessons set them side by side.
{
  const engine = readFileSync("components/lesson/Year2LessonEngine.tsx", "utf8");
  const skip = readFileSync("components/activities/SkipCount.tsx", "utf8");
  const sort = readFileSync("components/activities/OddEvenSort.tsx", "utf8");
  const sides: Array<[boolean, string]> = [
    [/realmId=\{realmId\}\s+sideBySide=\{isLevelFourNumber\}/.test(engine), "Level 4 Number Nexus lessons (only) must ask for the side-by-side cards"],
    [/className=\{sideBySide \? "mt-5 grid items-start gap-4 md:grid-cols-2" : "contents"\}/.test(skip), "The Level 4 algorithm builder must set its instruction choices beside its instructions"],
    [/md:grid-cols-\[minmax\(0,1\.1fr\)_minmax\(0,1fr\)\]/.test(skip) && /\{algorithmOutputCorrect \? \(\s+<div className="grid gap-3">/.test(skip), "The Week 11 algorithm card must put its pattern question beside the steps once output 4 is right"],
    [/className=\{sideBySide \? "mt-6 grid items-start gap-4 md:grid-cols-2" : "contents"\}/.test(sort), "The Level 4 odd/even sort must set \"Choose the rule\" beside the hoops"],
  ];
  for (const [ok, message] of sides) assert(ok, message);
}

// Fraction boxes (LATER-105): empty fraction and mixed-number boxes were nearly invisible outside Level 6, where the
// outline was switched on. Every level outlines an empty box, and a filled box keeps the same border width.
{
  const typed = readFileSync("components/activities/TypedResponseActivity.tsx", "utf8");
  assert(!/outlineFractionBoxes/.test(typed), "Fraction box outlines must not be switched on for one level only");
  assert(/const fractionBoxBorder = \(value: string\) =>\s+value \? "rounded-lg border-2 border-transparent bg-transparent" : "rounded-lg border-2 border-slate-400 bg-slate-50";/.test(typed),
    "Every empty fraction box must have an outline, and a filled one the same border width");
  // LATER-102: the "Your number" row appeared on the first keystroke, so the boxes jumped and the page shrank.
  assert(/\{\/\* Shown from the start[^*]*\*\/\}\s+<div className="mt-3 flex min-h-\[3\.5rem\][^"]*">\s+Your number:/.test(typed),
    "The fraction box's \"Your number\" row must be there before the first keystroke, tall enough for the fraction");
}

// Measurelands intros (LATER-015): "Let's read!" (Week 3 thermometers) and "Let's explore!" (Week 7 angle types) ended at
// 827 on a 1180 x 820 screen. The thermometer's picture, name and reading share one row; the angle types sit in one row.
{
  const temperature = readFileSync("components/measurelands/MeasurelandsTemperatureCard.tsx", "utf8");
  const angle = readFileSync("components/measurelands/MeasurelandsAngleCard.tsx", "utf8");
  const intro = angle.slice(angle.indexOf("function IntroScene"), angle.indexOf("function PickAngleScene"));
  assert(/<div className="mt-1 flex flex-wrap items-center justify-center gap-1\.5[^"]*">\s+<span className="text-2xl" aria-hidden="true">\{b\.emoji\}<\/span>\{b\.label\}\s+<span[^>]*>\{b\.v\}°C<\/span>/.test(temperature),
    "The thermometer intro must set each picture, name and reading in one row");
  assert(/<div className="grid grid-cols-3 gap-2 lg:grid-cols-6">/.test(intro) && /const tile = 150;/.test(intro) && !/levelThree \? "grid/.test(intro),
    "Every angle intro must set its six angles in one row on a wide screen");
}

// Measurelands (round 4): tall pictures kept Next Question below a 1180 x 820 screen in Level 4 lessons and
// weekly quizzes. Each scene that ran past it is drawn to a fixed height at Level 4 and nowhere else.
{
  const area = readFileSync("components/measurelands/MeasurelandsAreaCard.tsx", "utf8");
  const ruler = readFileSync("components/measurelands/MeasurelandsRulerCard.tsx", "utf8");
  const runner = readFileSync("components/PracticeRunner.tsx", "utf8");
  const fits: Array<[boolean, string]> = [
    [/const pinNext = groundOrLevel1 \|\| \(\(isStatistics \|\| isMeasurement\) && levelNumber === 4\) \|\| level2MeasureCount;/.test(runner) && /const statusInBar = pinNext \|\| level2MeasureCard \|\| level3Ruler;/.test(runner) && /const nextRowClass = pinNext \? "sticky bottom-3/.test(runner),
      "Level 4 Measurelands lessons must show the answer message in the bar and pin Next Question on screen"],
    [/const gridMaxHeight = level === 4 && !testMode \? 280 : undefined;/.test(area) && /outline size=\{330\} maxHeight=\{gridMaxHeight\}/.test(area)
      && /style=\{\{ maxWidth: maxHeight \? Math\.min\(maxWidth, Math\.floor\(\(w \* maxHeight\) \/ h\)\) : maxWidth \}\}/.test(area),
      "Count the Squares and Part Units grids must be drawn at most 280 px tall in Level 4 lessons and weekly quizzes"],
    [/sharedTileSizes\(cmp\.a, cmp\.b, useLessonLevel\(\) === 4 \? 200 : undefined\)/.test(area),
      "Level 4 \"Do these cover the same area?\" shapes must be drawn at most 200 px tall"],
    [/const LEVEL4_RULER_MAX_PX = 260;/.test(ruler) && /const fitScreen = level === MEASURELANDS_L4_HANDS_ON_LEVEL && \(!assessmentMode \|\| weeklyQuiz\);/.test(ruler)
      && /const level4Fit = fitScreen \? fitToHeight\(task\.rulerCm, task\.object, LEVEL4_RULER_MAX_PX\)/.test(ruler)
      && /maxHeightPx=\{fitScreen \? LEVEL4_RULER_MAX_PX : undefined\}/.test(ruler),
      "Level 4 \"How long is it?\" (picked or typed) and \"Is Professor Gauge correct?\" must draw the ruler and picture at most 260 px tall"],
    [/if \(isDifferenceQuestion\) return DIFFERENCE_RULER_FIT;/.test(ruler) && /const DIFFERENCE_RULER_FIT = \{ scale: 1, maxPictureH: OBJ_H \};/.test(ruler),
      "Level 4 \"How much longer?\" bars must be drawn at scale 1"],
    [/const SPOT_WRONG_FIT = \{ scale: 0\.9, maxPictureH: OBJ_H \};/.test(ruler) && /precision=\{task\.precision\} flat fit=\{SPOT_WRONG_FIT\} \/>/.test(ruler),
      "Measurement Detective must draw its three rulers as slim bars at scale 0.9"],
  ];
  for (const [ok, message] of fits) assert(ok, message);
}

console.log(`PASS: Level 4 lesson integrity — ${RUNS} runs: Starpath Weeks 1 and 3 never build a picture twice and their retakes are new; Part Units is shown; tall Measurelands scenes are drawn to fit an iPad screen; display jobs never name a display; jug claims are misreadings; every Measurement choice shows its answer; thermometer readings are never digital; one ruler is right in every "Which ruler" and its sheet names it; Starpath briefs are true of every part as drawn, "from the brief" always shows its brief, weekly quizzes never show a lesson picture or board (Weeks 1, 3, 6, 7); quiz builds are worked from the brief alone inside one outline with numbers that never touch, and "Which one is complete?" reasons vary and read naturally; order cards never start sorted; "Which object is longer?" draws only long, thin objects; weather pictures never tell the temperature; the wording suits 9–10 year olds; Week 5 strategy sums use Year 4 numbers; Measurement weekly quizzes never repeat a question; Pattern Peaks, Statistica, Number and Chance quizzes have distinct questions with varied answers.`);
