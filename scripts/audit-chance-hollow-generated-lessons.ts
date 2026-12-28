import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { getChanceHollowLevel3TaskSet } from "@/data/activities/chanceHollow/level3";
import { getChanceHollowLevel4TaskSet } from "@/data/activities/chanceHollow/level4";
import { getChanceHollowLevel5TaskSet } from "@/data/activities/chanceHollow/level5";
import { getChanceHollowLevel6TaskSet } from "@/data/activities/chanceHollow/level6";
import { CHANCE_HOLLOW_PROGRAMS } from "@/data/programs/chanceHollow";

// Reproducible samples keep production builds from failing by random chance.
let auditSeed = 20261007;
Math.random = () => {
  auditSeed = (Math.imul(1664525, auditSeed) + 1013904223) >>> 0;
  return auditSeed / 4294967296;
};

const sourceFiles = [
  new URL("../data/activities/chanceHollow/level3.ts", import.meta.url),
  new URL("../data/activities/chanceHollow/level4.ts", import.meta.url),
  new URL("../data/activities/chanceHollow/level5.ts", import.meta.url),
  new URL("../data/activities/chanceHollow/level6.ts", import.meta.url),
];
const learnerCopyFiles = [
  ...sourceFiles,
  new URL("../components/chance-hollow/ChanceHollowLessonShell.tsx", import.meta.url),
];

for (const sourceFile of sourceFiles) {
  const source = readFileSync(fileURLToPath(sourceFile), "utf8");
  assert.doesNotMatch(source, /\b(?:poolGen|questionPool|lessonPool)\b/i, `${sourceFile.pathname} must not use fixed lesson question pools`);
}

for (const sourceFile of learnerCopyFiles) {
  const source = readFileSync(fileURLToPath(sourceFile), "utf8");
  assert.doesNotMatch(source, /\bcyan\b/i, `${sourceFile.pathname} must call the child-facing colour blue`);
}

const levels = [
  { level: 3, getTaskSet: getChanceHollowLevel3TaskSet },
  { level: 4, getTaskSet: getChanceHollowLevel4TaskSet },
  { level: 5, getTaskSet: getChanceHollowLevel5TaskSet },
  { level: 6, getTaskSet: getChanceHollowLevel6TaskSet },
] as const;

assert.equal(CHANCE_HOLLOW_PROGRAMS[6].length, 6, "Level 6 must contain six weeks");
assert.ok(CHANCE_HOLLOW_PROGRAMS[6].every((week) => week.lessons.length === 3), "Each Level 6 week must contain three lessons");
assert.deepEqual(
  [...new Set(CHANCE_HOLLOW_PROGRAMS[6].flatMap((week) => week.curriculum))].sort(),
  ["AC9M6P01", "AC9M6P02"],
  "Level 6 must stay within the Year 6 probability curriculum",
);

function semanticFingerprint(task: ReturnType<NonNullable<ReturnType<typeof getChanceHollowLevel5TaskSet>>["activities"][number]>) {
  if (task.kind !== "mcq") return JSON.stringify(task);
  return JSON.stringify({ ...task, options: [...task.options].sort() });
}

let lessonCount = 0;
for (const { level, getTaskSet } of levels) {
  for (let week = 1; week <= 6; week += 1) {
    for (let lesson = 1; lesson <= 3; lesson += 1) {
      const id = `y${level}-chance-w${week}-l${lesson}`;
      const taskSet = getTaskSet(id);
      assert.ok(taskSet, `${id} must have a generated task set`);
      assert.ok(taskSet.activities.length >= 3, `${id} must use at least three example activities or objects`);
      const lessonFingerprints = new Set<string>();
      let interactiveGenerators = 0;

      taskSet.activities.forEach((generate, index) => {
        let previous = generate();
        if (previous.kind !== "mcq") interactiveGenerators += 1;
        const fingerprints = new Set([semanticFingerprint(previous)]);
        for (let sample = 0; sample < 100; sample += 1) {
          const task = generate();
          assert.doesNotMatch(JSON.stringify(task), /\bcyan\b/i, `${id} activity ${index + 1} must call the colour blue`);
          if (level === 6 && "prompt" in task) {
            assert.ok(task.prompt.trim().split(/\s+/).length <= 18, `${id} activity ${index + 1} prompt must stay concise`);
          }
          assert.notStrictEqual(task, previous, `${id} activity ${index + 1} must create a new task object on every call`);
          if (task.kind === "mcq") {
            assert.ok(task.options.includes(task.answer), `${id} activity ${index + 1} must include its answer in its options`);
            // Year 3 has no fractions; "50/50" renders as a stacked fraction and gives the answer away.
            if (level === 3) assert.ok(task.options.every((option) => !/\d+\/\d+/.test(option)), `${id} activity ${index + 1} shows a fraction in an answer: ${task.options.join(" | ")}`);
            assert.equal(new Set(task.options).size, task.options.length, `${id} activity ${index + 1} must not contain duplicate options`);
          }
          const fingerprint = semanticFingerprint(task);
          fingerprints.add(fingerprint);
          lessonFingerprints.add(fingerprint);
          previous = task;
        }
        if (level >= 5) {
          assert.ok(fingerprints.size >= 2, `${id} activity ${index + 1} must vary beyond shuffled answer order`);
        }
      });
      if (level >= 5) {
        assert.ok(lessonFingerprints.size >= 18, `${id} must generate a broad set of fresh lesson-specific questions`);
      }
      if (level === 6) {
        assert.ok(interactiveGenerators >= 2, `${id} must use interactive mechanics for at least two of its three generators`);
      }
      lessonCount += 1;
    }
  }
}

// Level 3 "Explain the Chance Word": every chance word must sometimes be the answer,
// so children cannot learn that "Impossible" is always right.
const explainWordSet = getChanceHollowLevel3TaskSet("y3-chance-w1-l3")!;
const explainAnswers = new Set<string>();
for (let sample = 0; sample < 300; sample += 1) {
  const task = explainWordSet.activities[0]!();
  if (task.kind === "mcq") explainAnswers.add(task.answer.split(" — ")[0]!);
}
for (const word of ["Certain", "Likely", "Unlikely", "Impossible"]) {
  assert.ok(explainAnswers.has(word), `y3-chance-w1-l3 never has "${word}" as its answer`);
}

// Level 3 Week 2: "unlikely" cards must be possible, so the LEAST likely event and the
// IMPOSSIBLE pile each have one answer.
const everydaySet = getChanceHollowLevel3TaskSet("y3-chance-w2-l1")!;
for (let sample = 0; sample < 200; sample += 1) {
  const task = everydaySet.activities[0]!();
  if (task.kind !== "mcq") continue;
  for (const option of task.options) {
    assert.doesNotMatch(option, /grow 10 cm|snow inside|visit the moon/i, `y3-chance-w2-l1 offers "${option}", which is impossible, not unlikely`);
  }
}

// Level 3 Week 2 Lesson 3 gives reasons for many events, and Week 3 lists colours in sentence case.
const reasonPrompts = new Set<string>();
const reasonSet = getChanceHollowLevel3TaskSet("y3-chance-w2-l3")!;
for (let sample = 0; sample < 200; sample += 1) {
  const task = reasonSet.activities[0]!();
  if ("prompt" in task) reasonPrompts.add(task.prompt);
}
assert.ok(reasonPrompts.size >= 8, `y3-chance-w2-l3 only gives reasons for ${reasonPrompts.size} events`);
for (const lessonId of ["y3-chance-w3-l1", "y3-chance-w3-l2"]) {
  const outcomeSet = getChanceHollowLevel3TaskSet(lessonId)!;
  for (let sample = 0; sample < 100; sample += 1) {
    const task = outcomeSet.activities[0]!();
    if (task.kind !== "mcq") continue;
    for (const option of task.options) assert.doesNotMatch(option, /(?:,| or) [A-Z]/, `${lessonId} capitalises a colour mid-list: "${option}"`);
  }
}

// Level 5 Week 4 Lesson 2: the blue count is found, never read off the prompt or the chart.
const frequencySet = getChanceHollowLevel5TaskSet("y5-chance-w4-l2")!;
for (let sample = 0; sample < 1000; sample += 1) {
  const task = frequencySet.activities[2]!();
  if (task.kind !== "mcq" || !/How many blue results/.test(task.prompt)) continue;
  assert.doesNotMatch(task.prompt, new RegExp(`(^|\\D)${task.answer}(\\D|$)`), `y5-chance-w4-l2 prompt states its answer ${task.answer}: "${task.prompt}"`);
  if (task.visual?.type === "frequency") assert.ok(!task.visual.labels.includes("Blue"), `y5-chance-w4-l2 chart shows the blue count ${task.answer}`);
}

// Level 5 Week 4 Lesson 2: equal counts mark "They had equal frequency" right, never Outcome B.
let ties = 0;
for (let sample = 0; sample < 1000; sample += 1) {
  const task = frequencySet.activities[1]!();
  const counts = task.kind === "mcq" ? /A occurred (\d+) times and B occurred (\d+) times/.exec(task.prompt) : null;
  if (task.kind !== "mcq" || !counts) continue;
  const [a, b] = [Number(counts[1]), Number(counts[2])];
  const expected = a === b ? "They had equal frequency" : a > b ? "Outcome A" : "Outcome B";
  assert.equal(task.answer, expected, `y5-chance-w4-l2 marks "${task.answer}" right for ${a} and ${b}`);
  assert.ok(task.options.includes(expected), `y5-chance-w4-l2 hides the answer "${expected}"`);
  if (a === b) ties += 1;
}
assert.ok(ties > 0, "y5-chance-w4-l2 tie case was never drawn, so equal marking went untested");

// Level 5 Week 5 Lesson 1 bag comparison: Bag A and Bag B are each right 40–60% of the time,
// and the answer always matches each bag's target share.
const bagSet = getChanceHollowLevel5TaskSet("y5-chance-w5-l1")!;
const bagWins = { "Bag A": 0, "Bag B": 0 };
let bagTasks = 0;
while (bagTasks < 1000) {
  const task = bagSet.activities[1]!();
  if (task.kind !== "chanceCompare" || !task.tools.every((tool) => tool.visual.type === "bag")) continue;
  bagTasks += 1;
  const [shareA, shareB] = task.tools.map((tool) => {
    const [target, total] = (/^(\d+)\/(\d+) /.exec(tool.caption ?? "") ?? []).slice(1).map(Number) as [number, number];
    assert.equal(total, tool.visual.type === "bag" ? tool.visual.counters.length : -1, `y5-chance-w5-l1 caption "${tool.caption}" does not match the bag`);
    return target / total;
  }) as [number, number];
  assert.equal(task.answer, shareA > shareB ? "Bag A" : shareA < shareB ? "Bag B" : "They have the same chance", `y5-chance-w5-l1 marks "${task.answer}" for shares ${shareA} and ${shareB}`);
  if (task.answer in bagWins) bagWins[task.answer as keyof typeof bagWins] += 1;
}
for (const [bag, wins] of Object.entries(bagWins)) assert.ok(wins >= 400 && wins <= 600, `y5-chance-w5-l1: ${bag} is the answer ${wins} times in 1,000`);

// Level 4 Weeks 1–2 are read by 9 and 10 year olds: no babyish choices such as "The die likes both numbers".
for (const lessonId of ["y4-chance-w1-l1", "y4-chance-w1-l2", "y4-chance-w1-l3", "y4-chance-w2-l1", "y4-chance-w2-l2", "y4-chance-w2-l3"]) {
  const set = getChanceHollowLevel4TaskSet(lessonId)!;
  for (let sample = 0; sample < 200; sample += 1) {
    const task = set.activities[sample % set.activities.length]!();
    const shown = "options" in task && Array.isArray(task.options) ? task.options.join(" | ") : "";
    assert.doesNotMatch(shown, /\blikes\b|nicer colour|is shiny|always comes first|numbers come first|bag is small/i, `${lessonId} reads young: ${shown}`);
  }
}

console.log(`Chance Hollow generation audit passed: ${lessonCount} lessons, at least three fresh activity generators each, no fixed lesson pools.`);
