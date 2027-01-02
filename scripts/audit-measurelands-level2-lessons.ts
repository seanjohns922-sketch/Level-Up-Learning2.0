import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import {
  resetY2MeasurelandsLessonSessionState,
  resolveY2MeasurelandsLessonTask,
} from "../data/activities/year2Measurelands/registry";
import { buildY2MeasurelandsWeek1QuizTasks } from "../data/activities/year2Measurelands/week1Quiz";
import { buildY2MeasurelandsWeek2QuizTasks } from "../data/activities/year2Measurelands/week2Quiz";
import { buildY2MeasurelandsWeek3QuizTasks } from "../data/activities/year2Measurelands/week3Quiz";
import { buildY2MeasurelandsWeek4QuizTasks } from "../data/activities/year2Measurelands/week4Quiz";
import { buildY2MeasurelandsWeek5QuizTasks } from "../data/activities/year2Measurelands/week5Quiz";
import { buildY2MeasurelandsWeek6QuizTasks } from "../data/activities/year2Measurelands/week6Quiz";
import { buildY2MeasurelandsWeek7QuizTasks } from "../data/activities/year2Measurelands/week7Quiz";
import { measurelandsQuizRepeats, measurelandsShownKey } from "../data/activities/year2Measurelands/quizUtils";
import { Y2_CAPACITY_CONTAINERS } from "../data/activities/year2Measurelands/week3Lesson1";
import { MASS_OBJECTS } from "../data/activities/year1Measurelands/week2Lesson1";
import { buildY2MeasurelandsWeek5Lesson3QuizTasks, generateY2MeasurelandsWeek5Lesson3Task, resetY2MeasurelandsWeek5Lesson3TaskSessionState } from "../data/activities/year2Measurelands/week5Lesson3";
import guides from "../data/lesson-guides/measurement/level2.json" with { type: "json" };

// Level 2 Measurelands lessons, many runs each: every choice offers its answer
// once, and an intro never says a count that differs from the count pictured.
// Clock-reading answers do not always sit first, a fraction prompt does not say
// how many parts there are, and weekly quizzes do not repeat a question, in any
// of many draws (choices in a different order still count as a repeat). Skill
// guide examples give the same cube and cup counts the lessons picture.
const RUNS = 40;
const TASKS_PER_LESSON = 24;
const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

type Task = {
  kind: string;
  scene: string;
  prompt: string;
  speakText?: string;
  options?: Array<string | number | { id: string; label: string }>;
  correctAnswer?: string | number;
  correctOption?: string;
  correctOptionId?: string;
  teachingItems?: Array<{ label: string; cubes?: number; cups?: number }>;
  teachingPaths?: Array<{ objectLabel?: string; length: number }>;
  wrongTool?: { label: string };
  correctReason?: string;
  feedback?: { correct?: string; wrong?: string };
  monthLabel?: string;
  days?: number;
  paths?: Array<{ objectLabel?: string; label?: string }>;
  problemOptions?: string[];
  correctProblem?: string;
  estimateMeasurement?: { closeRange: [number, number] };
};
// Where the right reason sits in "What's wrong?" / "Why this unit?" (fairJudge) questions.
const fairJudgeSlots = new Set<number>();

const MONTH_DAYS: Record<string, number> = {
  January: 31, February: 28, March: 31, April: 30, May: 31, June: 30,
  July: 31, August: 31, September: 30, October: 31, November: 30, December: 31,
};

/** A calendar named after a real month has that month's days (February may have 29). */
function assertMonthDays(task: Task, where: string) {
  const days = task.monthLabel ? MONTH_DAYS[task.monthLabel] : undefined;
  if (days === undefined || task.days === undefined) return;
  assert(task.days === days || (task.monthLabel === "February" && task.days === 29), `${where}: ${task.monthLabel} is drawn with ${task.days} days.`);
}

const optionKey = (option: NonNullable<Task["options"]>[number]) =>
  typeof option === "object" ? option.id : String(option);

// "The apple is three cubes." -> the count said for each pictured object.
function spokenCounts(speakText: string, labels: string[]) {
  const counts = new Map<string, number>();
  for (const label of labels) {
    const match = new RegExp(`\\bthe ${label} (?:is|holds) (\\d+|${NUMBER_WORDS.join("|")})\\b`, "i").exec(speakText);
    if (match) {
      const spoken = match[1]!.toLowerCase();
      counts.set(label, /^\d+$/.test(spoken) ? Number(spoken) : NUMBER_WORDS.indexOf(spoken));
    }
  }
  return counts;
}

let tasks = 0;
let introsChecked = 0;
// "Which count is correct?": the right count is said first sometimes and second other times,
// and the wrong count is sometimes higher, sometimes lower.
const whichCountRight = new Set<string>();
const estimateRanks = new Set<number>();
// The Week 8 capstone lessons read or build a clock (AC9M2M04), not only turns.
const capstoneClocks = new Set<string>();
for (let run = 0; run < RUNS; run += 1) {
  resetY2MeasurelandsLessonSessionState();
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const lessonId = `y2-measurement-w${week}-l${lesson}`;
      for (let index = 0; index < TASKS_PER_LESSON; index += 1) {
        const difficulty = (["easy", "medium", "hard"] as const)[index % 3]!;
        const task = resolveY2MeasurelandsLessonTask(lessonId, difficulty) as Task | null;
        assert(task, `${lessonId} did not build a task.`);
        tasks += 1;
        const where = `${lessonId} ${task.kind}:${task.scene} "${task.prompt}"`;
        assert.doesNotMatch(`${task.prompt} ${task.speakText ?? ""}`, /NaN|undefined|null/, `${where} shows a broken value.`);
        // LATER-110: a tape measure can measure a hallway, a playground or a bridge, so it is never a wrong choice there.
        if (task.kind === "toolChoice" && task.scene === "best") {
          const tools = ((task as { tools?: { id: string; label: string }[] }).tools ?? []);
          const right = (task as { correctToolId?: string }).correctToolId;
          if (right === "wheel") assert(!tools.some((tool) => tool.id === "tape"), `${where} offers a tape measure as a wrong tool for a big space.`);
        }

        if (task.kind === "analogClock" && task.scene === "chooseClock") {
          const labels = (task.options ?? []).map((option) => (typeof option === "object" ? option.label : String(option)));
          assert(labels.every((label) => !/o'clock|past|quarter/i.test(label)), `${where} prints the times under the clocks.`);
        }
        if (task.kind === "toolChoice" && task.scene === "whyBad") {
          // A sensible informal tool (cubes for an eraser, footsteps for a room)
          // must never be called bad, so the reason is always too small or too big.
          assert.notEqual(task.correctReason, "Hard to use", `${where} calls a sensible tool bad.`);
          assert.notEqual(task.wrongTool?.label, "Cubes", `${where} calls cubes bad for a small object.`);
        }
        assertMonthDays(task, where);
        if (task.kind === "measurePath" && task.paths && task.paths.length > 1) {
          // Two cards with the same object name differ only by their count: a guessing pair.
          const names = task.paths.map((path) => path.objectLabel ?? path.label ?? "");
          assert.equal(new Set(names).size, names.length, `${where} shows the same object twice: ${names.join(", ")}.`);
        }
        if (task.scene === "fairJudge" && task.problemOptions && task.correctProblem) {
          fairJudgeSlots.add(task.problemOptions.indexOf(task.correctProblem));
          assert(!task.problemOptions.some((option) => /disappeared|broken|looks nicer|too tall/i.test(option)), `${where} offers a joke reason: ${task.problemOptions.join(" / ")}.`);
        }
        if (week === 8 && lesson >= 2 && task.kind === "analogClock") capstoneClocks.add(lessonId);
        if (task.scene === "estimateGuess" && task.options) {
          // "About how many?": only one choice is a sensible estimate, and it is not always the middle one.
          const answer = Number(task.correctAnswer);
          const [low, high] = task.estimateMeasurement?.closeRange ?? [answer, answer];
          const near = (task.options as number[]).filter((option) => option >= low && option <= high);
          assert.deepEqual(near, [answer], `${where}: ${near.join(", ")} are all close estimates.`);
          estimateRanks.add([...(task.options as number[])].sort((a, b) => a - b).indexOf(answer));
        }
        if (task.scene === "whichCount") {
          const [first, second] = [...task.prompt.matchAll(/counted (\d+)/g)].map((match) => Number(match[1]));
          const answer = Number(task.correctAnswer);
          whichCountRight.add(answer === first ? "first" : "second");
          whichCountRight.add((answer === first ? second! : first!) > answer ? "wrong-high" : "wrong-low");
        }
        if (task.scene === "order" && task.feedback?.wrong) {
          // The wrong-answer tip orders the same way the prompt asks.
          const biggestFirst = /heaviest to lightest|greatest to least/i.test(task.prompt);
          assert.equal(/most first|biggest count goes first/i.test(task.feedback.wrong), biggestFirst, `${where}: the tip "${task.feedback.wrong}" orders the other way.`);
        }
        if (task.options?.length) {
          const keys = task.options.map(optionKey);
          assert.equal(new Set(keys).size, keys.length, `${where} repeats an option.`);
          const answer = task.correctOptionId ?? task.correctOption ?? task.correctAnswer;
          if (answer !== undefined) assert(keys.includes(String(answer)), `${where} does not offer its answer.`);
        }

        const pictured = [
          ...(task.teachingItems ?? []).map((item) => [item.label.toLowerCase(), item.cubes ?? item.cups] as const),
          ...(task.teachingPaths ?? []).map((path) => [(path.objectLabel ?? "").toLowerCase(), path.length] as const),
        ].filter(([label, count]) => label && count !== undefined);
        if (task.scene === "intro" && task.speakText && pictured.length) {
          const said = spokenCounts(task.speakText, pictured.map(([label]) => label));
          for (const [label, count] of pictured) {
            if (!said.has(label)) continue;
            introsChecked += 1;
            assert.equal(said.get(label), count, `${where}: the narration says the ${label} is ${said.get(label)}, the picture shows ${count}.`);
          }
        }
      }
    }
  }
}

assert(introsChecked > 0, "No intro narration was checked.");
assert(fairJudgeSlots.size >= 3, `The right reason always sits in the same slots: ${[...fairJudgeSlots].join(", ")}.`);
assert.equal(capstoneClocks.size, 2, `Week 8 capstone lessons without a clock: ${["y2-measurement-w8-l2", "y2-measurement-w8-l3"].filter((id) => !capstoneClocks.has(id)).join(", ")}.`);
assert.equal(estimateRanks.size, 3, `The right estimate is always the ${[...estimateRanks].join("/")} smallest choice.`);
assert.equal(whichCountRight.size, 4, `"Which count is correct?" always has the same child right or the same slip: ${[...whichCountRight].join(", ")}.`);

const readClockAnswerSlots = new Set<number>();
const quizzes: Array<[number, () => unknown[]]> = [
  [1, buildY2MeasurelandsWeek1QuizTasks],
  [2, buildY2MeasurelandsWeek2QuizTasks],
  [3, buildY2MeasurelandsWeek3QuizTasks],
  [4, buildY2MeasurelandsWeek4QuizTasks],
  [5, buildY2MeasurelandsWeek5QuizTasks],
  [6, buildY2MeasurelandsWeek6QuizTasks],
  [7, buildY2MeasurelandsWeek7QuizTasks],
];
for (const [week, build] of quizzes) {
  const quiz = build() as Task[];
  assert.equal(quiz.length, 15, `Week ${week} quiz needs 15 questions.`);
  const seen = new Set<string>();
  for (const task of quiz) {
    const where = `Week ${week} quiz ${task.kind}:${task.scene} "${task.prompt}"`;
    assert.doesNotMatch(task.prompt, /split into \d+ equal parts/, `${where} tells the child the number of parts.`);
    assertMonthDays(task, where);
    if (task.kind === "analogClock" && task.scene === "read" && task.options && task.options.length > 2) {
      readClockAnswerSlots.add(task.options.map(optionKey).indexOf(String(task.correctOptionId)));
    }
    // Every weekly quiz question can be got wrong: practice-only scenes stay in the lessons.
    assert(!["measureYourWay", "estimateReveal", "measureIt"].includes(task.scene), `${where} cannot be got wrong.`);
    const { target: _target, ...content } = task as Task & { target?: number };
    const signature = JSON.stringify(content);
    // Week 5 Lesson 3 has only three distinct fraction pictures (halves,
    // quarters, eighths), so its five quiz slots must repeat two of them.
    if (!(week === 5 && task.kind === "fractionTurn")) assert(!seen.has(signature), `${where} repeats an earlier question.`);
    seen.add(signature);
  }
}
const QUIZ_DRAWS = 300;
for (const [week, build] of quizzes) {
  for (let draw = 0; draw < QUIZ_DRAWS; draw += 1) {
    const quiz = build() as Task[];
    const repeats = measurelandsQuizRepeats(quiz as Parameters<typeof measurelandsQuizRepeats>[0]);
    assert.equal(repeats.length, 0, `Week ${week} quiz draw ${draw + 1} repeats "${(repeats[0] as Task | undefined)?.prompt}".`);
    // The two "My Busy Week" slots ask different questions, not the same one on new dates.
    if (week === 7) assert.notEqual(quiz[13]!.prompt, quiz[14]!.prompt, `Week 7 quiz draw ${draw + 1} asks "${quiz[14]!.prompt}" twice.`);
  }
}
assert(readClockAnswerSlots.size >= 2, "Clock-reading answers always sit in the same option slot.");
// The clock and turn quizzes draw again each attempt: not one fixed quiz with fixed answer slots.
for (const [week, build] of quizzes.filter(([week]) => week === 5 || week === 6)) {
  const drawn = new Set<string>();
  const slotsBySlot = new Map<number, Set<string>>();
  for (let draw = 0; draw < 50; draw += 1) {
    const quiz = build() as Task[];
    drawn.add(measurelandsShownKey(quiz.map((task) => ({ ...task, options: undefined }))));
    quiz.forEach((task, slot) => {
      const answer = task.kind === "fractionTurn" ? task.correctOption : task.kind === "analogClock" ? String(task.correctOptionId) : null;
      if (!answer || !task.options) return;
      const position = task.options.map(optionKey).indexOf(answer);
      slotsBySlot.set(slot, (slotsBySlot.get(slot) ?? new Set()).add(String(position)));
    });
  }
  assert(drawn.size > 1, `Week ${week} quiz is the same quiz every attempt.`);
  const fixed = [...slotsBySlot].filter(([, positions]) => positions.size === 1).map(([slot]) => slot + 1);
  assert(fixed.length === 0, `Week ${week} quiz questions ${fixed.join(", ")} always have the answer in the same slot.`);
}
// "Teddy" in a guide is the lessons' "Teddy Bear", so match on the first word.
const pooled = [
  ...MASS_OBJECTS.map((o) => ({ label: o.label, count: o.cubes, unit: "cubes" })),
  ...Y2_CAPACITY_CONTAINERS.map((c) => ({ label: c.label, count: c.cups, unit: "cups" })),
];
let guideCounts = 0;
type GuidePart = { type?: string; object?: string; cubes?: number; n?: number; label?: string; icon?: string };
type GuideEntry = { visual?: { kind?: string; title?: string; categories?: string[]; values?: number[]; rows?: GuidePart[][] } };
// Each guide object with its count: a column graph's bars, a balance of cubes or a labelled row of cups.
function guideObjectCounts(visual: NonNullable<GuideEntry["visual"]>): Array<{ label: string; count: number; unit: string }> {
  if (visual.kind === "bars") {
    // The lessons draw blocks, cubes and cups, never a column graph.
    assert(!/Mass in cubes|Capacity in cups|Length in blocks/.test(visual.title ?? ""), `A guide draws ${visual.title} as a column graph.`);
    return [];
  }
  return (visual.rows ?? []).flat().flatMap((part) => {
    if (part.type === "balance" && part.object && part.cubes !== undefined) return [{ label: part.object.replace(/^\P{L}+/u, ""), count: part.cubes, unit: "cubes" }];
    const cups = part.type === "counters" ? /^(.+): (\d+) cups$/.exec(part.label ?? "") : null;
    if (cups) {
      assert.equal(Number(cups[2]), part.n, `A guide labels ${cups[1]} ${cups[2]} cups but draws ${part.n}.`);
      return [{ label: cups[1]!, count: part.n!, unit: "cups" }];
    }
    return [];
  });
}
for (const [key, guide] of Object.entries(guides as Record<string, GuideEntry>)) {
  if (!guide.visual) continue;
  for (const { label, count, unit } of guideObjectCounts(guide.visual)) {
    const match = pooled.find((item) => item.unit === unit && item.label.toLowerCase().split(" ")[0] === label.toLowerCase().split(" ")[0]);
    if (!match) continue;
    guideCounts += 1;
    assert.equal(count, match.count, `Guide ${key}: ${label} is ${count} ${unit}, but the lessons show ${match.count}.`);
  }
}
assert(guideCounts > 0, "No guide counts were checked.");

// Week 5 Lesson 3 fractions (L2-ML-01), every item the lesson and its quiz can draw: an unequal whole
// never shades a unit fraction or a fraction that is a choice (so "not equal parts" is the only right
// answer), its parts are plainly different sizes, and an equal whole's answer names its parts.
type FractionTask = { kind: string; scene: string; parts?: number; sizes?: number[]; shadedParts?: number; options: string[]; correctOption: string; feedback?: { wrong?: string } };
const CHOICE_VALUE: Record<string, number> = { "one half": 1 / 2, "one quarter": 1 / 4, "one eighth": 1 / 8 };
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
let fractionItems = 0;
let unequalItems = 0;
function assertFractionItem(task: FractionTask, where: string) {
  if (task.kind !== "fractionTurn" || task.scene === "turn") return;
  fractionItems += 1;
  assert.doesNotMatch(task.feedback?.wrong ?? "", /make \d+ (halves|quarters) of/, `${where}: garbled wrong sheet "${task.feedback?.wrong}".`);
  if (task.scene !== "fraction") return;
  const parts = task.parts!;
  if (!task.sizes) {
    assert.equal(CHOICE_VALUE[task.correctOption], (task.shadedParts ?? 1) / parts, `${where}: ${task.shadedParts} of ${parts} equal parts is not ${task.correctOption}.`);
    return;
  }
  unequalItems += 1;
  assert.equal(task.correctOption, "not equal parts", `${where}: an unequal whole must answer "not equal parts".`);
  assert.equal(task.sizes.length, parts, `${where}: ${parts} parts but ${task.sizes.length} sizes.`);
  assert(Math.max(...task.sizes) / Math.min(...task.sizes) >= 1.5, `${where}: parts ${task.sizes.join(":")} look nearly equal.`);
  const total = task.sizes.reduce((a, b) => a + b, 0);
  const shaded = task.sizes.slice(0, task.shadedParts ?? 1).reduce((a, b) => a + b, 0);
  const g = gcd(shaded, total);
  assert.notEqual(shaded / g, 1, `${where}: sizes ${task.sizes.join(":")} shade exactly 1/${total / g}, a unit fraction.`);
  for (const option of task.options) {
    const value = CHOICE_VALUE[option];
    if (value !== undefined) assert(Math.abs(shaded / total - value) > 0.05, `${where}: sizes ${task.sizes.join(":")} shade ${shaded}/${total}, which is (nearly) "${option}", a choice.`);
  }
}
resetY2MeasurelandsWeek5Lesson3TaskSessionState();
for (let i = 0; i < 40; i += 1) assertFractionItem(generateY2MeasurelandsWeek5Lesson3Task("y2-measurement-w5-l3", "medium") as unknown as FractionTask, `W5 L3 item ${i + 1}`);
for (let draw = 0; draw < 200; draw += 1) {
  for (const task of buildY2MeasurelandsWeek5Lesson3QuizTasks() as unknown as FractionTask[]) assertFractionItem(task, `W5 L3 quiz draw ${draw + 1}`);
  for (const task of buildY2MeasurelandsWeek5QuizTasks() as unknown as FractionTask[]) assertFractionItem(task, `Week 5 quiz draw ${draw + 1}`);
}
assert(unequalItems > 0 && fractionItems > unequalItems, "No Week 5 Lesson 3 fraction items were checked.");

// Week 2 and Week 3 count cards (must-fix 3a): after a right typed count, Next Question sat at 882 / 924 on a
// 1180 x 820 screen. The answer message moves to the lesson bar, Next is pinned on screen, and a lesson's typed
// count sits beside the scales or cups once they match.
{
  const runner = readFileSync("components/PracticeRunner.tsx", "utf8");
  const stage = readFileSync("components/measurelands/MeasurelandsMeasureStage.tsx", "utf8");
  assert.match(runner, /const level2MeasureCard = isMeasurement && levelNumber === 2 && \(task\.kind === "massMeasure" \|\| task\.kind === "capacityMeasure"\);/, "Level 2 mass and capacity cards must be named for the lesson bar.");
  assert.match(runner, /const level2MeasureCount = level2MeasureCard && task\.scene === "count";/, "Only the Level 2 count cards pin Next Question (a pinned Next would cover the last choice elsewhere).");
  assert.match(runner, /const pinNext = groundOrLevel1 \|\| \(\(isStatistics \|\| isMeasurement\) && levelNumber === 4\) \|\| level2MeasureCount;/, "Level 2 count cards must pin Next Question on screen.");
  assert.match(runner, /const statusInBar = pinNext \|\| level2MeasureCard \|\| level3Ruler;/, "Every Level 2 mass and capacity card must put the answer message in the lesson bar, so Next stays on screen after a right answer.");
  assert.match(runner, /const nextRowClass = pinNext \? "sticky bottom-3/, "Only pinned cards may make Next Question sticky.");
  assert.match(stage, /const typedCount = useLessonLevel\(\) === 2 && answers\.length > 0;/, "A Level 2 lesson's or weekly quiz's count is typed.");
  assert.match(stage, /const beside = typedCount && \(kind === "cube" \|\| kind === "cup"\);/, "A Level 2 lesson's or weekly quiz's cube or cup box, then its typed count, must sit beside the cubes or cups.");
  // LATER-109: the hint over a typed count says type, not tap.
  assert.match(stage, /addUnitsHint\(kind, count, target, objectLabel, typedCount\)/, "A Level 2 typed count's hint must say type, not tap.");
  assert.match(stage, /className=\{beside \? "grid items-center gap-4 md:grid-cols-\[minmax\(0,1fr\)_320px\]" : "space-y-4"\}/, "The typed count's beside layout must stay two columns.");
  assert.match(stage, /border-\[#ead6a8\] bg-white px-4 py-3 \$\{beside \? "flex-col text-center" : ""\}/, "Beside the scene, the cube or cup box must stack upright.");
}

// Week 2 and Week 3 mass and capacity choice cards (must-fix 4a): on a 1180 x 820 screen the "same mass" choices
// reached 914, a fourth scale 993, four or five containers 852, and after a right answer Next sat at 815-1009. In
// lessons the scale to match, the typed box and the reasons sit beside the scales, four or five scales or containers
// sit in one row (containers drawn narrow), and the "Not quite" stacks of units are never taller than ten units.
{
  const mass = readFileSync("components/measurelands/MeasurelandsMassMeasureCard.tsx", "utf8");
  const capacity = readFileSync("components/measurelands/MeasurelandsCapacityMeasureCard.tsx", "utf8");
  const replay = readFileSync("components/show-me-why/ReplayStage.tsx", "utf8");
  assert.match(mass, /const beside = useLessonLevel\(\) === 1 \|\| level2Fit;/, "A Level 2 lesson's scale to match must sit beside the same-mass choices.");
  assert.match(mass, /const fourInRow = level2Fit && items\.length === 4;/, "A Level 2 lesson's four scales to order must sit in one row.");
  assert.match(mass, /className=\{`grid gap-3 sm:grid-cols-3 \$\{fourInRow \? "lg:grid-cols-4" : ""\}`\}/, "The four-scale row must be four columns.");
  assert.match(mass, /const typedBeside = useLevel2ScreenFit\(assessmentMode\);\n/, "A Level 2 lesson's \"how many more cubes\" box must sit beside the scales.");
  assert.match(mass, /const reasonsBeside = useLevel2ScreenFit\(assessmentMode\);/, "A Level 2 lesson's \"Prove it\" reasons must sit beside the scales.");
  assert.match(mass, /<DifferenceScene task=\{task\} onCorrect=\{onCorrect\} onWrong=\{onWrong\} assessmentMode=\{assessmentMode\} \/>/, "The difference card must know a quiz from a lesson.");
  assert.match(mass, /<ReasonScene task=\{task\} onCorrect=\{onCorrect\} onWrong=\{onWrong\} assessmentMode=\{assessmentMode\} \/>/, "The reason card must know a quiz from a lesson.");
  assert.match(capacity, /const narrow = useLevel2ScreenFit\(assessmentMode\);/, "A Level 2 lesson's containers to order must be drawn narrow.");
  assert.match(capacity, /const rowClass = !narrow \? "" : items\.length === 4 \? "lg:grid-cols-4" : items\.length === 5 \? "lg:grid-cols-5" : "";/, "A Level 2 lesson's four or five containers must sit in one row.");
  assert.match(capacity, /const objH = narrow \? 48 : compact \? 64 : 88;/, "Narrow containers must draw a smaller picture.");
  assert.match(capacity, /const cupSize = narrow \? 16 : compact \? 24 : 30;/, "Narrow containers must draw smaller cups.");
  assert.match(replay, /const unitH = Math\.min\(14, Math\.floor\(160 \/ max\) - 2\);/, "A \"Not quite\" stack of units must never be taller than ten units.");
}

// Week 2 and Week 3 weekly quizzes (must-fix 5): on a 1180 x 820 screen Next sat at 807-1054 on the count, "how
// many more", order, "same mass" and "Prove it" cards, and a fourth scale was below the screen; the cube or cup
// box now sits beside the scene while the child fills it, as the typed count does after. A weekly quiz
// (QuizPicksContext) now uses the lesson's fitted layouts; pre-tests and post-tests keep theirs. Several balances on
// one quiz page lost their beam and post: fixed gradient ids pointed every drawing at the first, hidden, card.
{
  const picks = readFileSync("lib/quiz-picks.ts", "utf8");
  const session = readFileSync("app/session/page.tsx", "utf8");
  const mass = readFileSync("components/measurelands/MeasurelandsMassMeasureCard.tsx", "utf8");
  const capacity = readFileSync("components/measurelands/MeasurelandsCapacityMeasureCard.tsx", "utf8");
  const svgIds = readFileSync("lib/svg-ids.ts", "utf8");
  assert.match(picks, /export function useLevel2ScreenFit\(assessmentMode: boolean\): boolean \{\n  const quiz = useQuizPicks\(\);\n  return useLessonLevel\(\) === 2 && \(!assessmentMode \|\| quiz\);\n\}/, "The Level 2 fitted layout must cover lessons and weekly quizzes only.");
  assert.match(session, /<QuizPicksContext\.Provider value>[\s\S]{0,900}<TaskRenderer[\s\S]{0,200}assessmentMode\s+weeklyQuiz/, "The weekly quiz's hands-on cards must sit inside QuizPicksContext, so they get the fitted layout.");
  assert.equal(mass.match(/const level2Fit = useLevel2ScreenFit\(assessmentMode\);/g)?.length, 2, "The order and same-mass cards must both use the Level 2 fitted layout.");
  assert.match(mass, /<div className=\{level2Fit \? "mx-auto max-w-\[290px\]" : undefined\}>\n\s+<BalanceScale/, "Three scales to order must be drawn a little smaller, so Next stays on screen.");
  assert.match(svgIds, /const prefix = useId\(\)\.replace\(\/\[\^a-zA-Z0-9\]\/g, ""\);/, "SVG gradient ids must be unique to each drawing.");
  for (const [name, source] of [["mass", mass], ["capacity", capacity]] as const) {
    assert.doesNotMatch(source, /<(linearGradient|radialGradient|clipPath|pattern|filter|mask) id="/, `The ${name} card must not use a fixed SVG id (a hidden quiz card's copy draws nothing).`);
    assert.doesNotMatch(source, /url\(#/, `The ${name} card must fill from its own drawing's ids.`);
  }
  assert.equal(mass.match(/const svg = useSvgIds\(\);/g)?.length, 2, "The balance cube and the brass balance must each name their own gradients.");
  // The capacity card draws one SVG unit, the cup (the never-shown spoon drawing was removed).
  assert.equal(capacity.match(/const svg = useSvgIds\(\);/g)?.length, 1, "The cup must name its own gradients.");
  assert.doesNotMatch(capacity, /function SpoonUnit\(/, "The unused spoon drawing must not come back.");
  // Week 4 "Why did the count change?": the last reason reached 928 and Next 886-928 in the weekly quiz.
  const tool = readFileSync("components/measurelands/MeasurelandsToolChoiceCard.tsx", "utf8");
  assert.match(tool, /function SameObjectScene[\s\S]{0,300}const beside = useLessonLevel\(\) === 2;/, "Level 2 \"Why did the count change?\" must set its reasons beside the measurements.");
  assert.match(tool, /<div className="grid items-center gap-4 lg:grid-cols-\[minmax\(0,1fr\)_300px\]">\n\s+\{rows\}\n\s+<div className="space-y-3">\{object\}\{reasons\}<\/div>/, "The object and reasons must sit in one column beside the three measurements.");
}

// Week 4 weekly quiz "Best guess", "Guess & check" and "Which is longer?" (must-fix 6): after an answer the quiz card
// showed "Correct: about 8 small blocks." or "Correct answer: … Your guess was …" and coloured the choices green and red.
// In a weekly quiz (QuizPicksContext) the card records the pick, keeps it after Back or Next and shows it as chosen only;
// lessons keep their answer and colours.
{
  const path = readFileSync("components/measurelands/MeasurelandsPathTaskCard.tsx", "utf8");
  for (const scene of ["EstimateGuessScene", "EstimateSliderScene", "EstimateLongerScene"]) {
    const body = path.slice(path.indexOf(`function ${scene}(`), path.indexOf("\n}\n", path.indexOf(`function ${scene}(`)));
    assert.match(body, /const quiz = useQuizPicks\(\);/, `${scene} must know a weekly quiz from a lesson.`);
    assert.match(body, /useKeptQuizWork<[^>]+>\(quiz, /, `${scene} must keep the child's answer in a weekly quiz.`);
  }
  assert.equal(path.match(/const reveal = isAnswered && !quiz;/g)?.length, 2, "Best guess and Which is longer? must show the answer only in a lesson.");
  assert.equal(path.match(/\{reveal && /g)?.length, 2, "The answer messages must be shown only when revealed.");
  assert.match(path, /\{!checked \|\| quiz \? \(/, "Guess & check must keep its slider, not the real length, in a weekly quiz.");
  assert.equal(path.match(/if \(quiz && (value|id) === selected\) return /g)?.length, 2, "A weekly quiz must colour the pick as chosen, never right or wrong.");
}

// Quiz card drawings keep ids unique to each drawing (must-fix 5 and 6): a weekly quiz keeps answered cards on the page,
// hidden, and a fixed id points every copy at the first, hidden one, which draws nothing (blocks, rods, stars, the jug's
// clip and the clock face went blank). Every quiz-reachable folder is checked.
{
  const FOLDERS = ["components/measurelands", "components/starpath", "components/chance-hollow", "components/statistica", "components/activities", "components/assessment", "components/lesson", "components/quiz", "components/show-me-why", "components/drag"];
  const files = FOLDERS.flatMap((folder) => readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".tsx")).map((name) => `${folder}/${name}`));
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    assert.doesNotMatch(source, /url\(#[A-Za-z][\w-]*\)/, `${file} fills from a fixed SVG id; use useSvgIds (lib/svg-ids).`);
  }
  assert.ok(files.length > 200, `Only ${files.length} quiz card files were checked.`);
}

console.log(`Measurelands Level 2 lessons: ${tasks} generated tasks, options distinct and answered, ${introsChecked} intro counts match their pictures; ${quizzes.length} weekly quizzes without repeats in ${QUIZ_DRAWS} draws each, clock answers in ${readClockAnswerSlots.size} slots; ${guideCounts} guide counts match the lessons; ${fractionItems} Week 5 fraction items (${unequalItems} unequal wholes) never shade a choice.`);
