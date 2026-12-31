import assert from "node:assert/strict";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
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

// CH3-15, CH3-24: Level 3 guides use the lesson's own chance words and never call an
// impossible event unlikely.
{
  const guides = readFileSync(fileURLToPath(new URL("../data/lesson-guides/chance/level3.json", import.meta.url)), "utf8");
  assert.doesNotMatch(guides, /very likely|equal chance,|grow 10 cm/i, "A Level 3 chance guide uses a word the lessons do not, or calls an impossible event unlikely.");
}

// CH3-14, CH3-21: a "likely" card is never something nearly everyone would call certain, and
// no question offers two ways of saying the same outcome.
{
  const source = readFileSync(fileURLToPath(new URL("../data/activities/chanceHollow/level3.ts", import.meta.url)), "utf8");
  assert.doesNotMatch(source, /sleep tonight|eat some food today|have a drink today|Having a drink today/, "A Level 3 'likely' event is one many children would call certain.");
  assert.doesNotMatch(source, /tails facing up|heads facing up/, "A Level 3 coin question offers a second way of saying heads or tails.");
}

// CH3-03: Level 3 answers do not walk through the slots (3, 4, 1, 2, ...): a slot one step
// after the last answer's slot must not be the rule. Chance words keep the line's order.
for (let week = 1; week <= 6; week += 1) for (let lesson = 1; lesson <= 3; lesson += 1) {
  const id = `y3-chance-w${week}-l${lesson}`;
  getChanceHollowLevel3TaskSet(id)!.activities.forEach((generate, index) => {
    const slots: number[] = [];
    for (let sample = 0; sample < 200; sample += 1) {
      const task = generate();
      if (task.kind !== "mcq" || task.options.length < 3) continue;
      const words = ["Impossible", "Unlikely", "Even chance", "Likely", "Certain"];
      if (task.options.every((option) => words.includes(option))) {
        assert.deepEqual(task.options, [...task.options].sort((a, b) => words.indexOf(a) - words.indexOf(b)), `${id} activity ${index + 1} chance words are out of line order`);
        continue;
      }
      slots.push(task.options.indexOf(task.answer));
    }
    const stepping = slots.slice(1).filter((slot, at) => slot === (slots[at]! + 1) % 4).length;
    assert.ok(slots.length < 20 || stepping / (slots.length - 1) < 0.5, `${id} activity ${index + 1} answers step through the slots (${stepping} of ${slots.length - 1})`);
  });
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

// Level 5 audit 28 Dec: answers that were fixed in place, giveaways, and charts that must vary.
{
  const draw = (lessonId: string, slot: number | "teaching", n = 400) => {
    const set = getChanceHollowLevel5TaskSet(lessonId)!;
    return Array.from({ length: n }, () => (slot === "teaching" ? set.teaching() : set.activities[slot]!()));
  };
  const mcqs = (tasks: PracticeTask[]) => tasks.filter((task): task is Extract<PracticeTask, { kind: "mcq" }> => task.kind === "mcq");
  // W3 L2 "most/least likely difference" and the 36-pair count never light up the answer's cells.
  for (const task of [...mcqs(draw("y5-chance-w3-l2", 1)), ...mcqs(draw("y5-chance-w3-l1", "teaching")), ...mcqs(draw("y5-chance-w3-l2", 2))]) {
    if (task.visual?.type === "diceGrid") assert.equal(task.visual.highlight, -1, `Level 5 dice grid highlights the answer: "${task.prompt}"`);
  }
  // W3 L2 Chanzia's 1-in-6 claim (Roller until CH5-26): the verdict changes with the difference checked.
  assert.ok(new Set(mcqs(draw("y5-chance-w3-l2", 2)).map((task) => task.answer.startsWith("Chanzia is wrong"))).size === 2, "y5-chance-w3-l2 Chanzia check always has the same verdict");
  // W5 L2 estimate: A and B are each the answer, and the answer always has the larger count.
  const estimates = mcqs(draw("y5-chance-w5-l2", "teaching"));
  for (const task of estimates) {
    const [, a, b] = /A occurred (\d+) times and B occurred (\d+) times/.exec(task.prompt)!.map(Number);
    assert.equal(task.answer, a! > b! ? "Outcome A" : "Outcome B", `y5-chance-w5-l2 marks ${task.answer} for ${a} and ${b}`);
  }
  assert.equal(new Set(estimates.map((task) => task.answer)).size, 2, "y5-chance-w5-l2 estimate answer is always the same outcome");
  // W1 L3 bag check: the "must be more likely" trap always names the colour with fewer counters (never a second true answer).
  for (const task of mcqs(draw("y5-chance-w1-l3", 1))) {
    if (task.visual?.type !== "bag") continue;
    const tally = new Map<string, number>();
    task.visual.counters.forEach((colour) => tally.set(colour, (tally.get(colour) ?? 0) + 1));
    const trap = task.options.find((option) => option.endsWith("must be more likely"));
    if (!trap || new Set(tally.values()).size === 1) continue;
    const [fewer] = [...tally.entries()].sort((x, y) => x[1] - y[1])[0]!;
    const NAMES: Record<string, string> = { "#ef5b62": "Red", "#3b82f6": "Blue", "#d946ef": "Pink", "#f5b942": "Gold", "#22c55e": "Green" };
    assert.equal(trap, `${NAMES[fewer]} must be more likely`, `y5-chance-w1-l3 offers a second true answer: "${trap}"`);
  }
  // W6 L3 verdict: "<x> came up most often" is only offered when it is the answer and true, so a close
  // chart (which usually still has one bar a count higher) never has two true verdicts.
  for (const task of [...mcqs(draw("y5-chance-w6-l3", "teaching")), ...mcqs(draw("y5-chance-w6-l3", 0)), ...mcqs(draw("y5-chance-w6-l3", 1))]) {
    if (task.visual?.type !== "frequency") continue;
    const { labels, counts } = task.visual;
    const top = Math.max(...counts);
    for (const option of task.options.filter((text) => text.endsWith("came up most often in this investigation"))) {
      assert.equal(option, task.answer, `y5-chance-w6-l3 offers a true "most often" verdict as a wrong choice: "${option}" for ${counts.join("/")}`);
      assert.equal(counts.filter((count) => count === top).length, 1, `y5-chance-w6-l3 names a winner for a tied chart: ${counts.join("/")}`);
      // A die face reads "The 3 came up…"; a colour "Gold came up…".
      assert.ok(option.replace(/^The (?=\d )/, "").startsWith(`${labels[counts.indexOf(top)]!} `), `y5-chance-w6-l3 "most often" names the wrong bar: "${option}" for ${counts.join("/")}`);
    }
  }
  // W1 L2 die lists never repeat a number; W1 L2 no longer repeats the coin item as its first activity.
  for (const task of mcqs(draw("y5-chance-w1-l2", 1))) for (const option of task.options) {
    const values = option.split(", ");
    assert.equal(new Set(values).size, values.length, `y5-chance-w1-l2 lists a die number twice: "${option}"`);
  }
  assert.ok(mcqs(draw("y5-chance-w1-l2", 0)).every((task) => !/coin/.test(task.prompt)), "y5-chance-w1-l2 activity 1 repeats the coin teaching item");
  // W4 L3 two-group chart: the total is the trials per group, and the two frequencies differ.
  for (const task of mcqs(draw("y5-chance-w4-l3", 2))) {
    assert.ok(task.visual?.type === "frequency" && task.visual.totalLabel?.endsWith("trials per group") && task.visual.counts[0] !== task.visual.counts[1], `y5-chance-w4-l3 group chart is wrong: ${JSON.stringify(task.visual)}`);
  }
  // W6 L1 plan table: "different totals for every row" is true of real tables, so it is never a wrong choice.
  for (const task of mcqs(draw("y5-chance-w6-l1", 2))) assert.ok(!task.options.some((option) => /different total for every row/.test(option)), "y5-chance-w6-l1 treats different row totals as wrong");
  // W2 L3 hidden bias is its own lesson: no W2 L2 "which colour is more likely, and why" items.
  for (const slot of [1, 2] as const) for (const task of mcqs(draw("y5-chance-w2-l3", slot))) assert.match(task.prompt, /hidden bias/, `y5-chance-w2-l3 repeats a W2 L2 item: "${task.prompt}"`);
  // W5 L3 / W6 L3 fair charts are never perfectly flat.
  for (const [lessonId, slot] of [["y5-chance-w5-l3", 0], ["y5-chance-w5-l3", 1], ["y5-chance-w6-l3", 0]] as const) {
    for (const task of mcqs(draw(lessonId, slot))) {
      if (task.visual?.type === "frequency") assert.ok(new Set(task.visual.counts).size > 1, `${lessonId} shows a perfectly flat fair chart`);
    }
  }
}

console.log(`Chance Hollow generation audit passed: ${lessonCount} lessons, at least three fresh activity generators each, no fixed lesson pools.`);
