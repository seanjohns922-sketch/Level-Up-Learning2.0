import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";
import { generatePrepWeek10TaskByKind } from "@/data/activities/prep/week10";
import { generatePrepWeek9TaskByKind } from "@/data/activities/prep/week9";
import { generatePrepWeek6TaskByKind } from "@/data/activities/prep/week6";

type GroundObjectType = Extract<PracticeTask, { kind: "groundBuild" }>["objectType"];
type GroundPatternLayout = NonNullable<Extract<PracticeTask, { kind: "groundFlash" }>["patternLayout"]>;
type GroundSequenceTask = Extract<PracticeTask, { kind: "groundSequence" }>;
type GroundCompareTask = Extract<PracticeTask, { kind: "groundCompare" }>;
type GroundOrderTapTask = Extract<PracticeTask, { kind: "groundOrderTap" }>;

type Lesson1Kind =
  | "tap_number"
  | "quick_count_flash"
  | "what_comes_next"
  | "what_comes_before"
  | "count_backward"
  | "match_collection"
  | "which_is_bigger"
  | "which_is_smaller"
  | "order_the_numbers"
  | "number_path_review"
  | "teen_number_match"
  | "build_the_number"
  | "make_ten_review"
  | "same_or_different"
  | "review_bonus_round";

type Week11Memory = {
  cursor: number;
  recentTargets: number[];
  recentKinds: string[];
  recentPositions: number[];
  recentObjects: GroundObjectType[];
  recentLayouts: GroundPatternLayout[];
  lastUnit?: string;
};

const OBJECTS: GroundObjectType[] = [
  "stars",
  "crystals",
  "robot_tokens",
  "energy_orbs",
  "planets",
  "blocks",
  "dots",
  "rockets",
  "number_orbs",
];

const ROTATION: Lesson1Kind[] = [
  "tap_number",
  "quick_count_flash",
  "what_comes_next",
  "what_comes_before",
  "count_backward",
  "match_collection",
  "which_is_bigger",
  "which_is_smaller",
  "order_the_numbers",
  "number_path_review",
  "teen_number_match",
  "build_the_number",
  "make_ten_review",
  "same_or_different",
  "review_bonus_round",
];

const memoryByLesson = new Map<string, Week11Memory>();

function getMemory(lessonId: string) {
  const existing = memoryByLesson.get(lessonId);
  if (existing) return existing;
  const created: Week11Memory = {
    cursor: 0,
    recentTargets: [],
    recentKinds: [],
    recentPositions: [],
    recentObjects: [],
    recentLayouts: [],
  };
  memoryByLesson.set(lessonId, created);
  return created;
}

function pushRecent<T>(list: T[], value: T, limit: number) {
  list.push(value);
  while (list.length > limit) list.shift();
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(items: readonly T[] | T[]) {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex]!, next[index]!];
  }
  return next;
}

function chooseRecentSafe<T>(pool: readonly T[] | T[], recent: T[]) {
  let candidate = pool[randInt(0, pool.length - 1)]!;
  for (let attempts = 0; attempts < 4; attempts += 1) {
    const lastTwo = recent.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every((value) => value === candidate)) {
      candidate = pool[randInt(0, pool.length - 1)]!;
      continue;
    }
    break;
  }
  return candidate;
}

function numberWord(value: number) {
  const words = [
    "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten",
    "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty",
  ];
  return words[value] ?? String(value);
}

function stageTargets(memory: Week11Memory, difficulty: Difficulty) {
  if (difficulty === "easy") {
    if (memory.cursor < 4) return [9, 10, 11, 12, 13, 14];
    if (memory.cursor < 9) return [11, 12, 13, 14, 15, 16];
    return [12, 13, 14, 15, 16, 17, 18, 19];
  }
  if (difficulty === "medium") return [10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  return [11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
}

function pickTarget(memory: Week11Memory, difficulty: Difficulty) {
  const target = chooseRecentSafe(stageTargets(memory, difficulty), memory.recentTargets);
  pushRecent(memory.recentTargets, target, 6);
  return target;
}

function pickObject(memory: Week11Memory) {
  const objectType = chooseRecentSafe(OBJECTS, memory.recentObjects);
  pushRecent(memory.recentObjects, objectType, 6);
  return objectType;
}

function pickLayout(memory: Week11Memory, preferred?: GroundPatternLayout[]) {
  const pool: GroundPatternLayout[] = preferred ?? ["dice", "domino", "symmetry", "ten_frame"];
  const layout = chooseRecentSafe(pool, memory.recentLayouts);
  pushRecent(memory.recentLayouts, layout, 6);
  return layout;
}

function chooseAnswerPosition(memory: Week11Memory, optionCount: number) {
  const position = chooseRecentSafe(Array.from({ length: optionCount }, (_, index) => index), memory.recentPositions);
  pushRecent(memory.recentPositions, position, 5);
  return position;
}

function numeralOptions(target: number, memory: Week11Memory, optionCount = 3, spread = 2) {
  const nearby = shuffle(
    Array.from({ length: 21 }, (_, index) => index).filter((value) => value !== target && Math.abs(value - target) <= spread)
  );
  const distractors = nearby.slice(0, optionCount - 1);
  const correctPosition = chooseAnswerPosition(memory, optionCount);
  const ordered = new Array<number>(optionCount);
  ordered[correctPosition] = target;
  const openPositions = Array.from({ length: optionCount }, (_, index) => index).filter((index) => index !== correctPosition);
  openPositions.forEach((position, index) => {
    ordered[position] = distractors[index] ?? Math.max(0, Math.min(20, target + index + 1));
  });
  return ordered.map((numeral, index) => ({ id: `w11-n-${target}-${index}-${numeral}`, numeral }));
}

function sequenceBundleOptions(correct: number[], memory: Week11Memory) {
  const targetSum = correct.reduce((sum, value) => sum + value, 0);
  const distractors = shuffle([
    correct.map((value, index) => (index === 0 ? value - 1 : value)),
    correct.map((value, index) => (index === correct.length - 1 ? value + 1 : value)),
    correct.map((value) => value + 1),
    correct.map((value) => value - 1),
  ])
    .map((values) => values.map((value) => Math.max(0, Math.min(20, value))))
    .filter((values, index, arr) => values.join(",") !== correct.join(",") && arr.findIndex((other) => other.join(",") === values.join(",")) === index)
    .slice(0, 2);
  const optionCount = distractors.length + 1;
  const correctPosition = chooseAnswerPosition(memory, optionCount);
  const options: Array<{ id: string; numerals: number[] }> = [];
  for (let index = 0, distractorIndex = 0; index < optionCount; index += 1) {
    if (index === correctPosition) {
      options.push({ id: `w11-bundle-${targetSum}-correct`, numerals: correct });
    } else {
      options.push({ id: `w11-bundle-${targetSum}-${index}`, numerals: distractors[distractorIndex++]! });
    }
  }
  return {
    options,
    correctOptionId: options[correctPosition]!.id,
  };
}

function makeSequenceTask(task: Omit<GroundSequenceTask, "kind">): PracticeTask {
  return { kind: "groundSequence", ...task };
}

function makeCompareTask(task: Omit<GroundCompareTask, "kind">): PracticeTask {
  return { kind: "groundCompare", ...task };
}

function makeOrderTapTask(task: Omit<GroundOrderTapTask, "kind">): PracticeTask {
  return { kind: "groundOrderTap", ...task };
}

function normalizeReviewCopy(task: PracticeTask, overrides?: { prompt?: string; speakText?: string; introPrompt?: string }) {
  switch (task.kind) {
    case "groundHunt":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Review run.",
        feedback: { correct: "Great reviewing!", wrong: "Check the number again." },
      } satisfies PracticeTask;
    case "groundFlash":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Watch closely.",
        revealMs: Math.max(700, (task.revealMs ?? 1200) - 250),
        feedback: { correct: "You remembered it!", wrong: "Try that review flash again." },
      } satisfies PracticeTask;
    case "groundMatch":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Review run.",
        feedback: { correct: "Matched perfectly!", wrong: "Check the quantity again." },
      } satisfies PracticeTask;
    case "groundCompare":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Compare carefully.",
        referenceGroup: undefined,
        feedback: { correct: "Great comparing!", wrong: "Compare those groups again." },
      } satisfies PracticeTask;
    case "groundOrderTap":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Put them in order.",
        badgeLabel: "Review Sort",
        feedback: { correct: "Sorted nicely!", wrong: "Try the order again." },
      } satisfies PracticeTask;
    case "groundBuild":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Build and check.",
        showExample: false,
        feedback: { correct: "Built just right!", wrong: "Try the target amount again." },
      } satisfies PracticeTask;
    case "groundOrdinal":
      return {
        ...task,
        prompt: overrides?.prompt ?? task.prompt,
        speakText: overrides?.speakText ?? task.speakText,
        introPrompt: overrides?.introPrompt ?? "Quick position review.",
        feedback: { correct: "You found the position!", wrong: "Check that place again." },
      } satisfies PracticeTask;
    default:
      return task;
  }
}

function createTapNumberTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "tap_number_quiz");
  if (task.kind !== "groundHunt") return task;
  return normalizeReviewCopy(task, {
    prompt: `Tap ${task.targetNumber}.`,
    speakText: `Tap ${numberWord(task.targetNumber)}.`,
    introPrompt: "Quick challenge.",
  });
}

function createQuickCountFlashTask(difficulty: Difficulty): PracticeTask {
  return normalizeReviewCopy(
    generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "quick_count_flash"),
    { prompt: "Quick count flash!", speakText: "Quick count flash.", introPrompt: "Watch closely." }
  );
}

function createMultipleMissingForwardTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const start = Math.max(0, pickTarget(memory, difficulty) - 3);
  const correct = [start + 1, start + 2];
  const bundle = sequenceBundleOptions(correct, memory);
  return makeSequenceTask({
    prompt: "Fill the missing numbers.",
    speakText: "Fill the missing numbers.",
    introPrompt: "Think through the path.",
    targetNumber: correct[1],
    sequence: [start, "__", "__", start + 3, start + 4],
    options: bundle.options,
    correctOptionId: bundle.correctOptionId,
    feedback: { correct: "You tracked both steps!", wrong: "Check each missing step carefully." },
  });
}

function createHiddenStartTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const end = Math.max(4, pickTarget(memory, difficulty) + 2);
  const correct = [end - 4, end - 3];
  const bundle = sequenceBundleOptions(correct, memory);
  return makeSequenceTask({
    prompt: "Which numbers start the path?",
    speakText: "Which numbers start the path?",
    introPrompt: "Look at the pattern.",
    targetNumber: correct[0],
    sequence: ["__", "__", end - 2, end - 1, end],
    options: bundle.options,
    correctOptionId: bundle.correctOptionId,
    feedback: { correct: "You found the hidden start!", wrong: "Use the numbers you can see." },
  });
}

function createBackwardReasoningTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const mid = Math.max(3, pickTarget(memory, difficulty));
  const correct = [mid + 1, mid - 2];
  const bundle = sequenceBundleOptions(correct, memory);
  return makeSequenceTask({
    prompt: "Count backward and fill the gaps.",
    speakText: "Count backward and fill the gaps.",
    introPrompt: "Step back each time.",
    targetNumber: mid,
    sequence: ["__", mid, mid - 1, "__", mid - 3],
    options: bundle.options,
    correctOptionId: bundle.correctOptionId,
    feedback: { correct: "Backward reasoning solved!", wrong: "Count back one step at a time." },
  });
}

function createMixedDirectionPathTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const descending = randInt(0, 1) === 0;
  if (descending) {
    const start = Math.max(4, pickTarget(memory, difficulty) + 1);
    const target = start - 3;
    const options = numeralOptions(target, memory, 3, 2);
    return makeSequenceTask({
      prompt: "Which number comes next in this path?",
      speakText: "Which number comes next in this path?",
      introPrompt: "Check the direction first.",
      targetNumber: target,
      sequence: [start, start - 1, start - 2, "__", start - 4],
      options,
      correctOptionId: options.find((option) => option.numeral === target)!.id,
      feedback: { correct: "You followed the direction!", wrong: "Check whether the path goes up or down." },
    });
  }
  const start = Math.max(0, pickTarget(memory, difficulty) - 3);
  const target = start + 3;
  const options = numeralOptions(target, memory, 3, 2);
  return makeSequenceTask({
    prompt: "Which number comes next in this path?",
    speakText: "Which number comes next in this path?",
    introPrompt: "Check the direction first.",
    targetNumber: target,
    sequence: [start, start + 1, start + 2, "__", start + 4],
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: { correct: "You followed the direction!", wrong: "Check whether the path goes up or down." },
  });
}

function createWhatComesNextTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (memory.cursor >= 7 && randInt(0, 1) === 0) return createMultipleMissingForwardTask(lessonId, difficulty);
  const start = Math.max(0, pickTarget(memory, difficulty) - 2);
  const target = start + 3;
  const options = numeralOptions(target, memory, 3, 2);
  return makeSequenceTask({
    prompt: "What comes next?",
    speakText: "What comes next?",
    introPrompt: "Count on.",
    targetNumber: target,
    sequence: [start, start + 1, start + 2, "__"],
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: { correct: "Sequence solved!", wrong: "Count on one more." },
  });
}

function createWhatComesBeforeTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (memory.cursor >= 8 && randInt(0, 1) === 0) return createHiddenStartTask(lessonId, difficulty);
  const target = Math.max(0, pickTarget(memory, difficulty) - 1);
  const options = numeralOptions(target, memory, 3, 2);
  return makeSequenceTask({
    prompt: "What comes before?",
    speakText: "What comes before?",
    introPrompt: "Think back one.",
    targetNumber: target,
    sequence: ["__", target + 1] as GroundSequenceTask["sequence"],
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: { correct: "You found it!", wrong: "Look one step back." },
  });
}

function createCountBackwardTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  if (memory.cursor >= 6) return createBackwardReasoningTask(lessonId, difficulty);
  const start = Math.max(3, pickTarget(memory, difficulty) + 2);
  const target = start - 2;
  const options = numeralOptions(target, memory, 3, 2);
  return makeSequenceTask({
    prompt: "Count backward.",
    speakText: "Count backward.",
    introPrompt: "Step back.",
    targetNumber: target,
    sequence: [start, start - 1, "__", start - 3],
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: { correct: "Backward path solved!", wrong: "Count back carefully." },
  });
}

function createMatchCollectionTask(difficulty: Difficulty): PracticeTask {
  return normalizeReviewCopy(
    generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "match_collection"),
    { prompt: "Match the collection.", speakText: "Match the collection.", introPrompt: "Look carefully." }
  );
}

function createCloseCompareTask(lessonId: string, difficulty: Difficulty, mode: "biggest" | "smallest"): PracticeTask {
  const memory = getMemory(lessonId);
  const base = Math.max(11, pickTarget(memory, difficulty));
  const values = shuffle([base - 1, base, Math.min(20, base + 1)]).map((value) => Math.max(0, value));
  const groups = values.map((quantity, index) => ({
    id: `compare-${mode}-${index}-${quantity}`,
    quantity,
    objectType: pickObject(memory),
    patternLayout: pickLayout(memory, quantity >= 10 ? ["ten_frame", "symmetry"] : undefined),
  }));
  const correct = mode === "biggest"
    ? groups.reduce((best, group) => (group.quantity > best.quantity ? group : best), groups[0]!)
    : groups.reduce((best, group) => (group.quantity < best.quantity ? group : best), groups[0]!);
  return makeCompareTask({
    prompt: mode === "biggest" ? "Which is bigger?" : "Which is smaller?",
    speakText: mode === "biggest" ? "Which is bigger?" : "Which is smaller?",
    introPrompt: "Compare carefully.",
    targetNumber: correct.quantity,
    comparisonType: mode,
    helperVariant: "flash",
    groups,
    correctGroupId: correct.id,
    feedback: { correct: "Great comparing!", wrong: "Those numbers are close. Compare again." },
  });
}

function createWhichIsBiggerTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  return createCloseCompareTask(lessonId, difficulty, "biggest");
}

function createWhichIsSmallerTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  return createCloseCompareTask(lessonId, difficulty, "smallest");
}

function createOrderTheNumbersTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const count = memory.cursor >= 9 ? 5 : 4;
  const start = Math.max(10, pickTarget(memory, difficulty) - 2);
  const source = shuffle(Array.from({ length: 7 }, (_, index) => Math.max(0, Math.min(20, start - 2 + index)))).slice(0, count);
  const direction: "ASC" | "DESC" = memory.cursor >= 11 && randInt(0, 1) === 0 ? "DESC" : "ASC";
  const ordered = [...source].sort((a, b) => (direction === "ASC" ? a - b : b - a));
  return makeOrderTapTask({
    prompt: direction === "ASC" ? "Order the numbers from smallest to biggest." : "Order the numbers from biggest to smallest.",
    speakText: direction === "ASC" ? "Order the numbers from smallest to biggest." : "Order the numbers from biggest to smallest.",
    introPrompt: "Sort without hints.",
    targetNumber: ordered[0]!,
    direction,
    uiMode: "order",
    badgeLabel: "Review Challenge",
    tiles: shuffle(source).map((numeral, index) => ({ id: `order-${numeral}-${index}`, numeral })),
    feedback: { correct: "Sorted nicely!", wrong: "Check the full order again." },
  });
}

function createNumberPathReviewTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  return createMixedDirectionPathTask(lessonId, difficulty);
}

function createTeenNumberMatchTask(difficulty: Difficulty): PracticeTask {
  return normalizeReviewCopy(
    generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "teen_number_match"),
    { prompt: "Match the teen number.", speakText: "Match the teen number.", introPrompt: "Think ten and extras." }
  );
}

function createBuildTheNumberTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, "build_number_lab");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: `Build ${task.targetNumber}.`,
    speakText: `Build ${numberWord(task.targetNumber)}.`,
    introPrompt: "Build it without help.",
  });
}

function createMakeTenReviewTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek6TaskByKind("y0-w11-l1", difficulty, "make_10_another_way");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: "Make 10 another way.",
    speakText: "Make ten another way.",
    introPrompt: "Show the whole with two parts.",
  });
}

function createSameOrDifferentTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  const a = Math.max(11, pickTarget(memory, difficulty));
  const same = randInt(0, 1) === 0;
  const difference = 1;
  const b = same ? a : Math.max(0, Math.min(20, a + (randInt(0, 1) === 0 ? difference : -difference)));
  return makeCompareTask({
    prompt: "Same or different?",
    speakText: "Same or different?",
    introPrompt: "Check both groups.",
    targetNumber: same ? a : b,
    comparisonType: "different",
    helperVariant: "flash",
    groups: [
      { id: `same-a-${a}`, quantity: a, objectType: pickObject(memory), patternLayout: pickLayout(memory, a >= 10 ? ["ten_frame", "symmetry"] : undefined) },
      { id: `same-b-${b}`, quantity: b, objectType: pickObject(memory), patternLayout: pickLayout(memory, b >= 10 ? ["ten_frame", "symmetry"] : undefined) },
    ],
    correctGroupId: same ? "same" : "different",
    feedback: { correct: "Nice checking!", wrong: "These groups are close. Check again." },
  });
}

function createReviewBonusRoundTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const pick = randInt(0, 5);
  if (pick === 0) return createMultipleMissingForwardTask(lessonId, difficulty);
  if (pick === 1) return createBackwardReasoningTask(lessonId, difficulty);
  if (pick === 2) return createOrderTheNumbersTask(lessonId, difficulty);
  if (pick === 3) return createCloseCompareTask(lessonId, difficulty, randInt(0, 1) === 0 ? "biggest" : "smallest");
  if (pick === 4) return createMakeTenReviewTask(difficulty);
  return createBuildTheNumberTask(difficulty);
}

type Lesson2Kind =
  | "quick_image_flash"
  | "build_it_fast"
  | "which_has_less"
  | "same_or_different"
  | "teen_number_builder"
  | "double_ten_frame_match"
  | "make_ten_visual"
  | "fast_subitise_round"
  | "quick_build_challenge"
  | "complete_the_frame"
  | "missing_part_to_ten"
  | "balance_the_groups"
  | "grouped_count_challenge"
  | "number_image_memory"
  | "speed_reactor_round";

const LESSON2_ROTATION: Lesson2Kind[] = [
  "quick_image_flash",
  "build_it_fast",
  "which_has_less",
  "same_or_different",
  "teen_number_builder",
  "double_ten_frame_match",
  "make_ten_visual",
  "fast_subitise_round",
  "quick_build_challenge",
  "complete_the_frame",
  "missing_part_to_ten",
  "balance_the_groups",
  "grouped_count_challenge",
  "number_image_memory",
  "speed_reactor_round",
];

type Lesson3Kind =
  | "multi_missing_paths"
  | "backward_multi_missing"
  | "mixed_direction_paths"
  | "close_quantity_comparison"
  | "order_teen_numbers"
  | "make_ten_tower"
  | "missing_part_tower"
  | "quick_image_memory"
  | "race_track_analysis"
  | "position_order_combo"
  | "challenge_reactor"
  | "tower_puzzle_room"
  | "double_ten_frame_challenge"
  | "fast_decision_round"
  | "master_floor";

const LESSON3_ROTATION: Lesson3Kind[] = [
  "multi_missing_paths",
  "backward_multi_missing",
  "mixed_direction_paths",
  "close_quantity_comparison",
  "order_teen_numbers",
  "make_ten_tower",
  "missing_part_tower",
  "quick_image_memory",
  "race_track_analysis",
  "position_order_combo",
  "challenge_reactor",
  "tower_puzzle_room",
  "double_ten_frame_challenge",
  "fast_decision_round",
  "master_floor",
];

function createSpeedFlashTask(
  lessonId: string,
  difficulty: Difficulty,
  {
    prompt,
    speakText,
    small = false,
    memoryMode = false,
    grouped = false,
  }: { prompt: string; speakText: string; small?: boolean; memoryMode?: boolean; grouped?: boolean }
): PracticeTask {
  const baseTask = generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "quick_count_flash");
  if (baseTask.kind !== "groundFlash") return baseTask;
  const memory = getMemory(lessonId);
  const target = small
    ? chooseRecentSafe([4, 5, 6, 7, 8, 9], memory.recentTargets)
    : Math.max(11, pickTarget(memory, difficulty));
  pushRecent(memory.recentTargets, target, 6);
  const options = numeralOptions(target, memory, 3, small ? 1 : 2);
  return {
    ...baseTask,
    prompt,
    speakText,
    introPrompt: memoryMode ? "Remember the image." : small ? "See it fast." : "Watch the quantity.",
    targetNumber: target,
    objectType: pickObject(memory),
    patternLayout: small
      ? pickLayout(memory, ["dice", "domino", "symmetry", "ten_frame"])
      : grouped
        ? pickLayout(memory, ["ten_frame", "symmetry"])
        : pickLayout(memory, target >= 10 ? ["ten_frame", "symmetry"] : ["domino", "symmetry", "ten_frame"]),
    revealMs: small ? 700 : memoryMode ? 900 : 1050,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: { correct: "Quick thinking!", wrong: "Picture the quantity again." },
  } satisfies PracticeTask;
}

function createFastBuildTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, "build_number_lab");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: `Build ${task.targetNumber} quickly.`,
    speakText: `Build ${numberWord(task.targetNumber)} quickly.`,
    introPrompt: "Build it fast.",
  });
}

function createTeenBuilderFluencyTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, "teen_builder");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: `Build ${task.targetNumber} with ten and extras.`,
    speakText: `Build ${numberWord(task.targetNumber)} with ten and extras.`,
    introPrompt: "Teen builder.",
  });
}

function createDoubleTenFrameMatchTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "teen_number_match");
  if (task.kind !== "groundMatch") return task;
  return normalizeReviewCopy(task, {
    prompt: "Match the double ten frame.",
    speakText: "Match the double ten frame.",
    introPrompt: "Think ten and extras.",
  });
}

function createMakeTenVisualTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek6TaskByKind("y0-w11-l2", difficulty, "make_10_another_way");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: "Build 10 with two parts.",
    speakText: "Build ten with two parts.",
    introPrompt: "See the whole and its parts.",
  });
}

function createMissingPartToTenTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek6TaskByKind("y0-w11-l2", difficulty, "build_missing_part_whole");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: "How many more to make 10?",
    speakText: "How many more to make ten?",
    introPrompt: "Picture the missing spaces.",
  });
}

function createCloseQuantityCompareTask(lessonId: string, difficulty: Difficulty, mode: "more" | "less"): PracticeTask {
  const memory = getMemory(lessonId);
  const base = Math.max(11, pickTarget(memory, difficulty));
  const other = Math.min(20, base + 1);
  const quantities = shuffle([base, other]);
  const groups = quantities.map((quantity, index) => ({
    id: `w11-l2-${mode}-${index}-${quantity}`,
    quantity,
    objectType: pickObject(memory),
    patternLayout: pickLayout(memory, ["ten_frame", "symmetry"]),
  }));
  const correct = groups.find((group) => group.quantity === (mode === "more" ? other : base))!;
  return makeCompareTask({
    prompt: mode === "more" ? "Which has more?" : "Which has less?",
    speakText: mode === "more" ? "Which has more?" : "Which has less?",
    introPrompt: "Compare fast.",
    targetNumber: correct.quantity,
    comparisonType: mode,
    helperVariant: "flash",
    groups,
    correctGroupId: correct.id,
    feedback: { correct: "You saw it quickly!", wrong: "These groups are close. Compare again." },
  });
}

function createCompleteFrameTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, "build_missing_part");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: `Complete the frame to make ${task.targetNumber}.`,
    speakText: `Complete the frame to make ${numberWord(task.targetNumber)}.`,
    introPrompt: "Finish the frame.",
  });
}

function createBalanceGroupsTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, "balance_groups");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: "Balance the groups.",
    speakText: "Balance the groups.",
    introPrompt: "Make them equal.",
  });
}

function createQuickBuildChallengeTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, "quick_build_flash");
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: `Quick build ${task.targetNumber}.`,
    speakText: `Quick build ${numberWord(task.targetNumber)}.`,
    introPrompt: "Build from the image.",
  });
}

function createLesson2Task(lessonId: string, difficulty: Difficulty, kind: Lesson2Kind): PracticeTask {
  switch (kind) {
    case "quick_image_flash":
      return createSpeedFlashTask(lessonId, difficulty, { prompt: "Quick image flash!", speakText: "Quick image flash." });
    case "build_it_fast":
      return createFastBuildTask(difficulty);
    case "which_has_less":
      return createCloseQuantityCompareTask(lessonId, difficulty, "less");
    case "same_or_different":
      return createSameOrDifferentTask(lessonId, difficulty);
    case "teen_number_builder":
      return createTeenBuilderFluencyTask(difficulty);
    case "double_ten_frame_match":
      return createDoubleTenFrameMatchTask(difficulty);
    case "make_ten_visual":
      return createMakeTenVisualTask(difficulty);
    case "fast_subitise_round":
      return createSpeedFlashTask(lessonId, difficulty, { prompt: "Fast subitise round!", speakText: "Fast subitise round.", small: true });
    case "quick_build_challenge":
      return createQuickBuildChallengeTask(difficulty);
    case "complete_the_frame":
      return createCompleteFrameTask(difficulty);
    case "missing_part_to_ten":
      return createMissingPartToTenTask(difficulty);
    case "balance_the_groups":
      return createBalanceGroupsTask(difficulty);
    case "grouped_count_challenge":
      return createSpeedFlashTask(lessonId, difficulty, { prompt: "How many are in the groups?", speakText: "How many are in the groups?", grouped: true });
    case "number_image_memory":
      return createSpeedFlashTask(lessonId, difficulty, { prompt: "Number image memory!", speakText: "Number image memory.", memoryMode: true, grouped: true });
    case "speed_reactor_round":
      {
        const pick = randInt(0, 4);
        if (pick === 0) return createSpeedFlashTask(lessonId, difficulty, { prompt: "Speed reactor round!", speakText: "Speed reactor round.", small: true });
        if (pick === 1) return createCloseQuantityCompareTask(lessonId, difficulty, "less");
        if (pick === 2) return createTeenBuilderFluencyTask(difficulty);
        if (pick === 3) return createMakeTenVisualTask(difficulty);
        return createMissingPartToTenTask(difficulty);
      }
  }
}

function createRaceTrackAnalysisTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l2", difficulty, "race_commander_place");
  if (task.kind !== "groundOrdinal") return task;
  return {
    ...task,
    prompt: "Race track analysis: What place did Numbot finish?",
    speakText: "Race track analysis. What place did Numbot finish?",
    introPrompt: "Tower race floor.",
    feedback: { correct: "Race floor cleared!", wrong: "Track the final order again." },
  } satisfies PracticeTask;
}

function createPositionOrderComboTask(difficulty: Difficulty): PracticeTask {
  const kinds = ["next_to", "left_right", "same_spatial", "position_sort"] as const;
  const kind = kinds[randInt(0, kinds.length - 1)]!;
  const task = generatePrepWeek9TaskByKind("y0-w9-l3", difficulty, kind);
  if (task.kind === "groundSpatial") {
    return {
      ...task,
      feedback: { correct: "Position chamber cleared!", wrong: "Check the positions carefully." },
    } satisfies PracticeTask;
  }
  return task;
}

function createChallengeReactorTask(difficulty: Difficulty): PracticeTask {
  const kinds = ["balance_groups", "build_missing_part", "teen_builder"] as const;
  const kind = kinds[randInt(0, kinds.length - 1)]!;
  const task = generatePrepWeek10TaskByKind("y0-w10-l3", difficulty, kind);
  if (task.kind !== "groundBuild") return task;
  return normalizeReviewCopy(task, {
    prompt: kind === "teen_builder" ? `Challenge Reactor: Build ${task.targetNumber} with ten and extras.` : kind === "balance_groups" ? "Challenge Reactor: Balance the groups." : `Challenge Reactor: Complete the build to make ${task.targetNumber}.`,
    speakText: kind === "teen_builder" ? `Challenge Reactor. Build ${numberWord(task.targetNumber)} with ten and extras.` : kind === "balance_groups" ? "Challenge Reactor. Balance the groups." : `Challenge Reactor. Complete the build to make ${numberWord(task.targetNumber)}.`,
    introPrompt: "Reactor chamber.",
  });
}

function createTowerPuzzleRoomTask(difficulty: Difficulty): PracticeTask {
  const kinds = ["order_numbers", "match_collection", "teen_number_match"] as const;
  const kind = kinds[randInt(0, kinds.length - 1)]!;
  const task = generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, kind);
  return normalizeReviewCopy(task, {
    prompt: kind === "order_numbers" ? "Tower puzzle room: Put the numbers in order." : kind === "match_collection" ? "Tower puzzle room: Match the collection." : "Tower puzzle room: Match the teen number.",
    speakText: kind === "order_numbers" ? "Tower puzzle room. Put the numbers in order." : kind === "match_collection" ? "Tower puzzle room. Match the collection." : "Tower puzzle room. Match the teen number.",
    introPrompt: "Puzzle floor.",
  });
}

function createDoubleTenFrameChallengeTask(difficulty: Difficulty): PracticeTask {
  const task = generatePrepWeek10TaskByKind("y0-w10-l1", difficulty, "teen_number_match");
  if (task.kind !== "groundMatch") return task;
  return normalizeReviewCopy(task, {
    prompt: "Double ten-frame challenge.",
    speakText: "Double ten frame challenge.",
    introPrompt: "Teen structure floor.",
  });
}

function createFastDecisionRoundTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const pick = randInt(0, 4);
  if (pick === 0) return createSpeedFlashTask(lessonId, difficulty, { prompt: "Fast decision round!", speakText: "Fast decision round.", small: true });
  if (pick === 1) return createCloseCompareTask(lessonId, difficulty, randInt(0, 1) === 0 ? "biggest" : "smallest");
  if (pick === 2) return createMixedDirectionPathTask(lessonId, difficulty);
  if (pick === 3) return createMissingPartToTenTask(difficulty);
  return createDoubleTenFrameChallengeTask(difficulty);
}

function createMasterFloorTask(lessonId: string, difficulty: Difficulty): PracticeTask {
  const pick = randInt(0, 5);
  if (pick === 0) return createBackwardReasoningTask(lessonId, difficulty);
  if (pick === 1) return createOrderTheNumbersTask(lessonId, difficulty);
  if (pick === 2) return createChallengeReactorTask(difficulty);
  if (pick === 3) return createRaceTrackAnalysisTask(difficulty);
  if (pick === 4) return createPositionOrderComboTask(difficulty);
  return createMakeTenReviewTask(difficulty);
}

function createLesson3Task(lessonId: string, difficulty: Difficulty, kind: Lesson3Kind): PracticeTask {
  switch (kind) {
    case "multi_missing_paths": return createMultipleMissingForwardTask(lessonId, difficulty);
    case "backward_multi_missing": return createBackwardReasoningTask(lessonId, difficulty);
    case "mixed_direction_paths": return createMixedDirectionPathTask(lessonId, difficulty);
    case "close_quantity_comparison": return createCloseCompareTask(lessonId, difficulty, randInt(0, 1) === 0 ? "biggest" : "smallest");
    case "order_teen_numbers": return createOrderTheNumbersTask(lessonId, difficulty);
    case "make_ten_tower": return createMakeTenReviewTask(difficulty);
    case "missing_part_tower": return createMissingPartToTenTask(difficulty);
    case "quick_image_memory": return createSpeedFlashTask(lessonId, difficulty, { prompt: "Quick image memory!", speakText: "Quick image memory.", memoryMode: true, grouped: true });
    case "race_track_analysis": return createRaceTrackAnalysisTask(difficulty);
    case "position_order_combo": return createPositionOrderComboTask(difficulty);
    case "challenge_reactor": return createChallengeReactorTask(difficulty);
    case "tower_puzzle_room": return createTowerPuzzleRoomTask(difficulty);
    case "double_ten_frame_challenge": return createDoubleTenFrameChallengeTask(difficulty);
    case "fast_decision_round": return createFastDecisionRoundTask(lessonId, difficulty);
    case "master_floor": return createMasterFloorTask(lessonId, difficulty);
  }
}

function nextKind<T extends string>(memory: Week11Memory, rotation: readonly T[]) {
  const kind = rotation[memory.cursor % rotation.length]!;
  memory.cursor += 1;
  pushRecent(memory.recentKinds, kind, 6);
  return kind;
}

function generateLesson1Task(lessonId: string, difficulty: Difficulty, kind: Lesson1Kind): PracticeTask {
  switch (kind) {
    case "tap_number":
      return createTapNumberTask(difficulty);
    case "quick_count_flash":
      return createQuickCountFlashTask(difficulty);
    case "what_comes_next":
      return createWhatComesNextTask(lessonId, difficulty);
    case "what_comes_before":
      return createWhatComesBeforeTask(lessonId, difficulty);
    case "count_backward":
      return createCountBackwardTask(lessonId, difficulty);
    case "match_collection":
      return createMatchCollectionTask(difficulty);
    case "which_is_bigger":
      return createWhichIsBiggerTask(lessonId, difficulty);
    case "which_is_smaller":
      return createWhichIsSmallerTask(lessonId, difficulty);
    case "order_the_numbers":
      return createOrderTheNumbersTask(lessonId, difficulty);
    case "number_path_review":
      return createNumberPathReviewTask(lessonId, difficulty);
    case "teen_number_match":
      return createTeenNumberMatchTask(difficulty);
    case "build_the_number":
      return createBuildTheNumberTask(difficulty);
    case "make_ten_review":
      return createMakeTenReviewTask(difficulty);
    case "same_or_different":
      return createSameOrDifferentTask(lessonId, difficulty);
    case "review_bonus_round":
      return createReviewBonusRoundTask(lessonId, difficulty);
  }
}

/** Repeating units drawn from four pictures: AB, then AAB and ABB, then ABC. */
const AB_UNITS = [["star", "crystal"], ["robot", "star"], ["planet", "robot"], ["crystal", "planet"], ["star", "robot"], ["crystal", "robot"]];
const AAB_ABB_UNITS = [["star", "star", "crystal"], ["robot", "robot", "planet"], ["robot", "crystal", "crystal"], ["planet", "star", "star"]];
const ABC_UNITS = [["star", "robot", "crystal"], ["planet", "crystal", "robot"], ["crystal", "planet", "star"]];
const PATTERN_TOKENS = ["star", "robot", "crystal", "planet"];

function unitPool(lessonId: string, difficulty: Difficulty) {
  if (difficulty === "easy") return AB_UNITS;
  if (difficulty === "hard" && lessonId !== "y0-w11-l1") return [...AAB_ABB_UNITS, ...ABC_UNITS];
  return [...AB_UNITS, ...AAB_ABB_UNITS];
}

/** A unit picked at random, never the one used just before, so a lesson does not ask the same pattern twice running. */
function pickUnit(memory: Week11Memory, pool: readonly string[][]) {
  const fresh = pool.filter((unit) => unit.join("|") !== memory.lastUnit);
  const unit = fresh[randInt(0, fresh.length - 1)]!;
  memory.lastUnit = unit.join("|");
  return unit;
}

export function generatePrepWeek11Task(lessonId: string, difficulty: Difficulty): PracticeTask {
  const memory = getMemory(lessonId);
  nextKind(memory, lessonId === "y0-w11-l3" ? LESSON3_ROTATION : lessonId === "y0-w11-l2" ? LESSON2_ROTATION : ROTATION);
  const repeatUnit = pickUnit(memory, unitPool(lessonId, difficulty));

  if (lessonId === "y0-w11-l3") {
    return {
      kind: "groundFoundation",
      mode: "create_pattern",
      prompt: `Create a repeating ${repeatUnit.join("-then-")} pattern.`,
      speakText: `Create a repeating ${repeatUnit.join(" then ")} pattern.`,
      repeatUnit,
      repeats: difficulty === "hard" ? 3 : 2,
    };
  }

  if (lessonId === "y0-w11-l1") {
    // Both wrong units break the repeat: one is too short, one carries an extra picture.
    const shortened = repeatUnit.slice(0, -1);
    const extended = [...repeatUnit, repeatUnit[0]!];
    return {
      kind: "groundFoundation",
      mode: "identify_pattern",
      prompt: "Which group is the repeating unit?",
      speakText: "Which group is the repeating unit?",
      sequence: Array.from({ length: 3 }, () => repeatUnit).flat(),
      options: shuffle([repeatUnit, shortened, extended]),
      answer: repeatUnit,
    };
  }

  // The strip stops at any point inside the unit, so the answer can be any of its pictures.
  const cut = randInt(0, repeatUnit.length - 1);
  const answer = repeatUnit[cut]!;
  const repeats = difficulty === "hard" ? 3 : 2;
  const sequence = [...Array.from({ length: repeats }, () => repeatUnit).flat(), ...repeatUnit.slice(0, cut), "?"];
  const unitTokens = [...new Set(repeatUnit)];
  const options = [...unitTokens, ...shuffle(PATTERN_TOKENS.filter((token) => !unitTokens.includes(token)))].slice(0, 3);
  return {
    kind: "groundFoundation",
    mode: "continue_pattern",
    prompt: "What comes next in the repeating pattern?",
    speakText: "What comes next in the repeating pattern?",
    sequence,
    options: shuffle(options),
    answer,
  };
}

export function generatePrepWeek11TaskByKind(
  lessonId: string,
  difficulty: Difficulty,
  kind: Lesson1Kind | Lesson2Kind | Lesson3Kind
): PracticeTask {
  if (lessonId === "y0-w11-l3") return createLesson3Task(lessonId, difficulty, kind as Lesson3Kind);
  if (lessonId === "y0-w11-l2") return createLesson2Task(lessonId, difficulty, kind as Lesson2Kind);
  return generateLesson1Task(lessonId, difficulty, kind as Lesson1Kind);
}

export function resetPrepWeek11TaskSessionState() {
  memoryByLesson.clear();
}
