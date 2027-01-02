import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  getY3MeasurelandsLessonQuizContribution,
  resetY3MeasurelandsLessonSessionState,
  resolveY3MeasurelandsLessonTask,
} from "../data/activities/year3Measurelands/registry";

// Level 3 Measurelands lessons and weekly-quiz contributions, sampled many times:
// every choice reads differently, sentences use "an" before vowels and "1 second"
// (not "1 seconds"), activity names read as sentences, and no lesson's weekly-quiz questions repeat.

type Task = Record<string, unknown> & { kind?: string; scene?: string; prompt?: string };

const DRAWS = 40;
const TASKS_PER_LESSON = 24;
const difficulties = ["easy", "medium", "hard"] as const;

function sentences(task: Task): string[] {
  const feedback = (task.feedback ?? {}) as Record<string, unknown>;
  return [task.prompt, task.speakText, task.statement, feedback.correct, feedback.wrong].filter((text): text is string => typeof text === "string");
}

function optionLabels(task: Task): string[] {
  const options = Array.isArray(task.options) ? task.options : [];
  return options.map((option) => (option && typeof option === "object" ? String((option as { label?: unknown }).label ?? JSON.stringify(option)) : String(option)));
}

function checkTask(where: string, task: Task) {
  const labels = optionLabels(task).map((label) => label.toLowerCase());
  assert.equal(new Set(labels).size, labels.length, `${where} ${task.kind}:${task.scene} shows the same choice twice: ${labels.join(" | ")}`);
  for (const text of [...sentences(task), ...optionLabels(task)]) {
    assert(!/\b[Aa] (?:apple|egg|orange|umbrella|eraser|ice)/.test(text), `${where}: "a" before a vowel sound in "${text}"`);
    assert(!/(?:^|[^\d.])1 (?:seconds|minutes|hours|metres|centimetres|grams|kilograms|litres|millilitres)\b/.test(text), `${where}: plural unit after 1 in "${text}"`);
    // MSR3-21: "How long is the scissors?" reads wrongly; the object is a pair of scissors.
    assert(!/\bis the scissors\b/.test(text), `${where}: "is the scissors" in "${text}"`);
    assert(!/(?:^|[^\d.])1 (?:seconds|minutes|hours)\b/.test(text), `${where}: plural unit after 1 in "${text}"`);
    assert(!/take to (?:a |the )?(?:flight|school day|car trip|swimming lesson|football game)\b/.test(text), `${where}: activity name does not read as a sentence in "${text}"`);
  }
  // MSR3-19: a check of Professor Gauge never announces a mistake, and "No" never asks for the unit already used.
  assert(!/mistake/i.test(String(task.badgeLabel ?? "")), `${where} ${task.kind}:${task.scene} badge "${task.badgeLabel}" says there is a mistake.`);
  if (task.scene === "mistakeCheck") {
    const shownUnit = / (kg|g)\.$/.exec(String(task.statement))?.[1];
    const named = shownUnit === "g" ? "grams" : "kilograms";
    assert(!optionLabels(task).some((label) => label.startsWith(`No — ${named}`)), `${where} offers ${named} for "${task.statement}".`);
  }
  // LATER-047/048/050: a picture shows the object named. A log is not a table, a sofa not a desk, a drop not a
  // cup, shopping bags not sugar, and the thing measured against the ruler is never itself a ruler.
  const objects = [task.object, ...(Array.isArray(task.items) ? task.items : [])].filter((o): o is Record<string, unknown> => Boolean(o && typeof o === "object"));
  for (const object of objects) {
    const label = String(object.label ?? "");
    const picture = typeof object.imageSrc === "string" || typeof object.image === "string";
    assert(picture || !/^(?:🪵|🛋️|💧|🛍️)$/.test(String(object.emoji ?? object.icon ?? "")) || /^(?:stick|plank|log|sofa|couch|water|drop|shopping)/.test(label), `${where}: "${label}" is drawn as ${String(object.emoji ?? object.icon)}.`);
    assert(!(task.kind === "rulerMeasure" && label === "ruler"), `${where}: the object measured with the ruler is a ruler.`);
  }
  // Year 3 compares angles with a right angle; naming them (acute, obtuse, reflex) is Year 4.
  assert(!(task.kind === "angleQuest" && task.scene === "classify"), `${where} asks a Year 4 angle-naming question.`);
}

// Answer patterns, tallied per kind:scene over every draw (MSR3-01): where the answer ranks among
// numeric choices of one unit, and where a Yes/No answer sits.
const TYPED_SCENES = new Set(["capacity:howMuchMore", "duration:howMuchLonger"]);
const ranks = new Map<string, number[]>();
const NUMERIC_CHOICE = /^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)$/;

function answerOf(task: Task) {
  const raw = task.correctOption ?? task.correctAnswer;
  return raw === undefined ? undefined : String(raw && typeof raw === "object" ? (raw as { label?: unknown }).label : raw);
}

// MSR3-27: two-way and three-way judgements give each answer a fair share.
const BALANCED_SCENES: Record<string, { answers: number; field: string }> = {
  "unitChoice:aboutMetre": { answers: 2, field: "correctOption" },
  "angleQuest:compareRight": { answers: 3, field: "correctCompare" },
};
const answerShares = new Map<string, Map<string, number>>();

function tallyPatterns(task: Task) {
  const scene = `${task.kind}:${task.scene}`;
  const balanced = BALANCED_SCENES[scene];
  if (balanced) {
    const shares = answerShares.get(scene) ?? new Map<string, number>();
    const value = String(task[balanced.field]);
    shares.set(value, (shares.get(value) ?? 0) + 1);
    answerShares.set(scene, shares);
  }
  const labels = optionLabels(task);
  const answer = answerOf(task);
  const at = answer === undefined ? -1 : labels.indexOf(answer);
  if (at < 0) return;
  const yes = labels.findIndex((label) => /^Yes\b/.test(label));
  const no = labels.findIndex((label) => /^No\b/.test(label));
  // MSR3-02: Yes is always the first button, so the answer's place says nothing.
  if (yes >= 0 && no >= 0) assert(yes < no, `${scene} lists No before Yes: ${labels.join(" | ")}`);
  const parsed = labels.map((label) => NUMERIC_CHOICE.exec(label));
  if (labels.length < 3 || TYPED_SCENES.has(scene) || !parsed.every(Boolean)) return;
  const units = parsed.map((match) => match![2]);
  // MSR3-03: the answer is never the only choice in its unit.
  assert(units.filter((unit) => unit === units[at]).length > 1 || new Set(units).size === 1, `${scene}: "${answer}" is the only choice in ${units[at]} (${labels.join(" | ")}).`);
  if (new Set(units).size !== 1) return;
  const values = parsed.map((match) => Number(match![1]));
  const rank = [...values].sort((a, b) => a - b).indexOf(values[at]!);
  const tally = ranks.get(scene) ?? Array.from({ length: labels.length }, () => 0);
  tally[rank]! += 1;
  ranks.set(scene, tally);
}

let checked = 0;
for (let draw = 0; draw < DRAWS; draw += 1) {
  resetY3MeasurelandsLessonSessionState();
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const lessonId = `y3-measurement-w${week}-l${lesson}`;
      for (let index = 0; index < TASKS_PER_LESSON; index += 1) {
        const task = resolveY3MeasurelandsLessonTask(lessonId, difficulties[index % 3]!) as Task | null;
        assert(task, `${lessonId} produced no task.`);
        checkTask(lessonId, task);
        tallyPatterns(task);
        checked += 1;
      }
    }
  }
}

// Week 7 Lesson 1 is Level 4's angle lesson unchanged; Level 4 owns and audits its quiz draws.
const SHARED_WITH_LEVEL_4 = new Set(["w7-l1"]);

let quizQuestions = 0;
for (let draw = 0; draw < DRAWS; draw += 1) {
  for (let week = 1; week <= 8; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const seen = new Set<string>();
      for (const task of getY3MeasurelandsLessonQuizContribution(`y3-measurement-w${week}-l${lesson}`) as Task[]) {
        checkTask(`Week ${week} Lesson ${lesson} quiz`, task);
        quizQuestions += 1;
        if (SHARED_WITH_LEVEL_4.has(`w${week}-l${lesson}`)) continue;
        const key = JSON.stringify({ ...task, feedback: undefined, speakText: undefined, options: [...optionLabels(task)].sort() });
        assert(!seen.has(key), `Week ${week} Lesson ${lesson} quiz repeats "${task.prompt}".`);
        seen.add(key);
      }
    }
  }
}

for (const [scene, shares] of answerShares) {
  const total = [...shares.values()].reduce((sum, count) => sum + count, 0);
  const fair = 1 / BALANCED_SCENES[scene]!.answers;
  assert(shares.size === BALANCED_SCENES[scene]!.answers && [...shares.values()].every((count) => count / total > fair * 0.6), `${scene} answers are lopsided: ${JSON.stringify(Object.fromEntries(shares))}`);
}

for (const [scene, tally] of ranks) {
  const total = tally.reduce((sum, count) => sum + count, 0);
  const ends = (tally[0]! + tally.at(-1)!) / total;
  assert(total < 30 || (ends > 0.25 && Math.max(...tally) / total < 0.6), `${scene}: the answer's size gives it away (ranks smallest to largest ${JSON.stringify(tally)}).`);
}

// MSR3-15: real-world facts agree across lessons. A basketball (about 600 g) is grams; the broom
// is about a metre in Week 2 Lesson 1, as Week 2 Lesson 3 and Week 8 Lesson 1 say.
const source = (file: string) => readFileSync(new URL(`../data/activities/year3Measurelands/${file}`, import.meta.url), "utf8");
assert(/label: "basketball", emoji: "[^"]+", unit: "g"/.test(source("massObjects.ts")), "A basketball must be measured in grams (about 600 g).");
const broomMetres = Number(/label: "broom", icon: "[^"]+", metres: ([\d.]+)/.exec(source("week2Lesson1.ts"))?.[1]);
assert(broomMetres >= 0.8 && broomMetres <= 1.2, `Week 2 Lesson 1 says a broom is ${broomMetres} m, but Week 2 Lesson 3 says about 1 m.`);

const guides = readFileSync(new URL("../data/lesson-guides/measurement/level3.json", import.meta.url), "utf8");
assert(!/\b(?:acute|obtuse|reflex)\b/i.test(guides), "Level 3 Measurelands guides name angle types, which is Year 4 content.");

// Week 1 line-up and "Where do we start?" rulers (must-fix 3a): a tall picture (toy car, feather, scissors) put the
// answers and Next Question below a 1180 x 820 screen. In lessons the picture is drawn shorter; quizzes and tests are unchanged.
{
  const ruler = readFileSync(new URL("../components/measurelands/MeasurelandsRulerCard.tsx", import.meta.url), "utf8");
  assert.match(ruler, /const LEVEL3_RULER_MAX_PX = 180;/, "Level 3 lesson rulers with a tall picture must be capped at 180 px.");
  assert.match(ruler, /const level3MaxPx = lineUp && !assessmentMode && lineUpTooTall\(task\.rulerCm, task\.object, LEVEL3_RULER_MAX_PX\) \? LEVEL3_RULER_MAX_PX : undefined;/, "Only a Level 3 lesson's too-tall line-up picture may be capped.");
  assert.match(ruler, /plain=\{weeklyQuiz\} maxHeightPx=\{level3MaxPx\} onSettle=\{setLinedUp\}/, "The Level 3 line-up ruler must take the cap.");
  assert.match(ruler, /fit=\{level3Lesson \? level3TallPictureFit\(task\.rulerCm, task\.object\) : undefined\}/, "The Level 3 lesson start-at-zero ruler must cap a tall picture.");
  assert.match(ruler, /weeklyQuiz=\{assessmentMode && weeklyQuiz\} lesson=\{!assessmentMode\} \/>/, "Start-at-zero must only cap pictures in lessons.");
}

// Week 1 two-ruler cards and Measurement Detective (must-fix 4a): a tall picture put the second choice at 879 and the
// detective's choices at 912-960 on a 1180 x 820 screen. In lessons both rulers share 240 px and the detective's
// tall picture is drawn shorter; the answer message sits in the lesson bar, so Next stays on screen. Quizzes are unchanged.
{
  const ruler = readFileSync(new URL("../components/measurelands/MeasurelandsRulerCard.tsx", import.meta.url), "utf8");
  const runner = readFileSync(new URL("../components/PracticeRunner.tsx", import.meta.url), "utf8");
  assert.match(ruler, /const LEVEL3_COMPARE_RULERS_PX = 240;/, "Level 3 lesson two-ruler cards must share 240 px.");
  assert.match(ruler, /const level3Lesson = useLessonLevel\(\) === MEASURELANDS_HANDS_ON_LEVEL && lesson;\n  \/\/ Level 4 "Which is longer\?"/, "The two-ruler card must know a Level 3 lesson.");
  assert.match(ruler, /return level3Lesson \? sharedFit\(LEVEL3_COMPARE_RULERS_PX\) : undefined;/, "Only a Level 3 lesson's two rulers may take the shared fit.");
  assert.match(ruler, /<CompareScene task=\{task\} onCorrect=\{onCorrect\} onWrong=\{onWrong\} lesson=\{!assessmentMode\} \/>/, "Two-ruler cards must only fit in lessons.");
  assert.match(ruler, /const level3Fit = level === MEASURELANDS_HANDS_ON_LEVEL && !lineUp && !assessmentMode \? level3TallPictureFit\(task\.rulerCm, task\.object, false\) : undefined;/, "A Level 3 lesson's detective ruler must cap a tall picture.");
  assert.match(ruler, /fit=\{level4Fit \?\? level3Fit\}/, "The detective ruler must take the cap.");
  assert.match(runner, /const level3Ruler = isMeasurement && levelNumber === 3 && task\.kind === "rulerMeasure";/, "Level 3 ruler cards must put the answer message in the lesson bar.");
  assert.match(runner, /const statusInBar = pinNext \|\| level2MeasureCard \|\| level3Ruler;/, "Level 3 ruler cards must put the answer message in the lesson bar.");
}

console.log(`Level 3 Measurelands lessons audit passed: ${checked} lesson tasks and ${quizQuestions} weekly-quiz questions checked.`);
