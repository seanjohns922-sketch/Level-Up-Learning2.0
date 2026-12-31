import type { Difficulty, PracticeTask } from "@/data/activities/year1/practice-task";

type GroundObjectType = "dots" | "gems" | "stars" | "blocks" | "robot_tokens" | "energy_orbs";
type GroundPromptType =
  | "number_to_numeral"
  | "numeral_to_group"
  | "group_to_numeral"
  | "number_to_objects"
  | "match_pair"
  | "word_audio_match"
  | "numeral_to_word"
  | "word_to_numeral"
  | "word_pair_match";

type GroundMatchTask = Extract<PracticeTask, { kind: "groundMatch" }>;
type GroundCollectTask = Extract<PracticeTask, { kind: "groundCollect" }>;
type GroundBuildTask = Extract<PracticeTask, { kind: "groundBuild" }>;
type GroundFlashTask = Extract<PracticeTask, { kind: "groundFlash" }>;
type GroundTapCountTask = Extract<PracticeTask, { kind: "groundTapCount" }>;
type GroundMoveCountTask = Extract<PracticeTask, { kind: "groundMoveCount" }>;
type GroundFeedTask = Extract<PracticeTask, { kind: "groundFeed" }>;
type GroundSoundCountTask = Extract<PracticeTask, { kind: "groundSoundCount" }>;

const OBJECT_TYPES: GroundObjectType[] = [
  "dots",
  "gems",
  "stars",
  "blocks",
  "robot_tokens",
  "energy_orbs",
];

const RECENT_TARGETS_LIMIT = 3;
const RECENT_OBJECTS_LIMIT = 3;
const RECENT_PROMPTS_LIMIT = 4;
const RECENT_POSITIONS_LIMIT = 3;

type GroundLessonMemory = {
  poolCursor: number;
  taskCounter: number;
  recentGameKinds: string[];
  recentTargets: number[];
  recentObjects: GroundObjectType[];
  recentPrompts: GroundPromptType[];
  recentAnswerPositions: number[];
};

const lessonMemory = new Map<string, GroundLessonMemory>();
const poolPattern = ["A", "B", "A", "C", "B", "C", "A"] as const;
const lesson2PoolPattern = ["A", "B", "D", "C", "E", "F", "A", "G", "B"] as const;
const lesson3PoolPattern = ["A", "B", "E", "C", "A", "F", "D", "G"] as const;

function getMemory(lessonId: string): GroundLessonMemory {
  const existing = lessonMemory.get(lessonId);
  if (existing) return existing;
  const created: GroundLessonMemory = {
    poolCursor: 0,
    taskCounter: 0,
    recentGameKinds: [],
    recentTargets: [],
    recentObjects: [],
    recentPrompts: [],
    recentAnswerPositions: [],
  };
  lessonMemory.set(lessonId, created);
  return created;
}

function pushRecent<T>(list: T[], value: T, max: number) {
  list.push(value);
  while (list.length > max) list.shift();
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j]!, next[i]!];
  }
  return next;
}

function sampleDistinct(values: number[], count: number, avoid: number[] = []) {
  const available = values.filter((value) => !avoid.includes(value));
  return shuffle(available).slice(0, count);
}

function pickTarget(memory: GroundLessonMemory) {
  const targets = [1, 2, 3, 4, 5];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = targets[randInt(0, targets.length - 1)]!;
    const lastTwo = memory.recentTargets.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every((value) => value === candidate)) continue;
    return candidate;
  }
  return targets[randInt(0, targets.length - 1)]!;
}

function pickObjectType(memory: GroundLessonMemory) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = OBJECT_TYPES[randInt(0, OBJECT_TYPES.length - 1)]!;
    const lastTwo = memory.recentObjects.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every((value) => value === candidate)) continue;
    return candidate;
  }
  return OBJECT_TYPES[randInt(0, OBJECT_TYPES.length - 1)]!;
}

function pickPromptType(memory: GroundLessonMemory, options: GroundPromptType[]) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = options[randInt(0, options.length - 1)]!;
    if (memory.recentPrompts[memory.recentPrompts.length - 1] === candidate) continue;
    return candidate;
  }
  return options[randInt(0, options.length - 1)]!;
}

function chooseCorrectPosition(memory: GroundLessonMemory) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = randInt(0, 2);
    const lastTwo = memory.recentAnswerPositions.slice(-2);
    if (lastTwo.length === 2 && lastTwo.every((value) => value === candidate)) continue;
    return candidate;
  }
  return randInt(0, 2);
}

function numberWord(value: number) {
  return ["zero", "one", "two", "three", "four", "five"][value] ?? String(value);
}

type GroundWordValue = "one" | "two" | "three" | "four" | "five";

function toGroundWord(value: number): GroundWordValue {
  return numberWord(value) as GroundWordValue;
}

function objectLabel(objectType: GroundObjectType) {
  if (objectType === "gems") return "gems";
  if (objectType === "stars") return "stars";
  if (objectType === "blocks") return "blocks";
  if (objectType === "robot_tokens") return "robot tokens";
  if (objectType === "energy_orbs") return "energy orbs";
  return "dots";
}

/** The object's name for a count: "1 robot token", "3 robot tokens". */
function countLabel(objectType: GroundObjectType, count: number) {
  const label = objectLabel(objectType);
  return count === 1 ? label.replace(/s$/, "") : label;
}

/** The collected thing, singular for one: "1 token", "3 tokens". */
function collectLabel(objectType: GroundObjectType, count: number) {
  const label = objectType === "energy_orbs" ? "orbs" : objectType === "robot_tokens" ? "tokens" : objectLabel(objectType);
  return count === 1 ? label.replace(/s$/, "") : label;
}

function recordGameKind(memory: GroundLessonMemory, value: string) {
  pushRecent(memory.recentGameKinds, value, 4);
}

function avoidRecentGameKind(memory: GroundLessonMemory, candidates: string[]) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const candidate = candidates[randInt(0, candidates.length - 1)]!;
    if (memory.recentGameKinds[memory.recentGameKinds.length - 1] === candidate) continue;
    return candidate;
  }
  return candidates[randInt(0, candidates.length - 1)]!;
}

function buildNumeralOptions(target: number, memory: GroundLessonMemory) {
  const distractors = sampleDistinct([1, 2, 3, 4, 5], 2, [target]);
  const correctPosition = chooseCorrectPosition(memory);
  const ordered = new Array<number>(3);
  ordered[correctPosition] = target;
  const remainingPositions = [0, 1, 2].filter((position) => position !== correctPosition);
  remainingPositions.forEach((position, index) => {
    ordered[position] = distractors[index]!;
  });
  pushRecent(memory.recentAnswerPositions, correctPosition, RECENT_POSITIONS_LIMIT);
  return ordered.map((numeral, index) => ({
    id: `n-${target}-${index}-${numeral}`,
    kind: "numeral" as const,
    numeral,
  }));
}

function buildQuantityOptions(target: number, objectType: GroundObjectType, memory: GroundLessonMemory) {
  const distractors = sampleDistinct([1, 2, 3, 4, 5], 2, [target]);
  const correctPosition = chooseCorrectPosition(memory);
  const ordered = new Array<number>(3);
  ordered[correctPosition] = target;
  const remainingPositions = [0, 1, 2].filter((position) => position !== correctPosition);
  remainingPositions.forEach((position, index) => {
    ordered[position] = distractors[index]!;
  });
  pushRecent(memory.recentAnswerPositions, correctPosition, RECENT_POSITIONS_LIMIT);
  return ordered.map((quantity, index) => ({
    id: `q-${target}-${index}-${quantity}`,
    kind: "quantity" as const,
    quantity,
    objectType,
  }));
}

function buildNumeralChoiceOptions(target: number, memory: GroundLessonMemory) {
  const distractors = sampleDistinct([1, 2, 3, 4, 5], 2, [target]);
  const correctPosition = chooseCorrectPosition(memory);
  const ordered = new Array<number>(3);
  ordered[correctPosition] = target;
  const remainingPositions = [0, 1, 2].filter((position) => position !== correctPosition);
  remainingPositions.forEach((position, index) => {
    ordered[position] = distractors[index]!;
  });
  pushRecent(memory.recentAnswerPositions, correctPosition, RECENT_POSITIONS_LIMIT);
  return ordered.map((numeral, index) => ({
    id: `choice-${target}-${index}-${numeral}`,
    numeral,
  }));
}

function buildPairOptions(target: number, objectType: GroundObjectType, memory: GroundLessonMemory) {
  const wrongNumbers = sampleDistinct([1, 2, 3, 4, 5], 2, [target]);
  const candidates = shuffle([
    { pairNumeral: target, pairQuantity: target },
    { pairNumeral: wrongNumbers[0]!, pairQuantity: target },
    { pairNumeral: target, pairQuantity: wrongNumbers[1]! },
  ]);
  const correctOptionId = `pair-${target}-${target}`;
  const options = candidates.map((option, index) => ({
    id: option.pairNumeral === target && option.pairQuantity === target ? correctOptionId : `pair-${index}-${option.pairNumeral}-${option.pairQuantity}`,
    kind: "pair" as const,
    objectType,
    pairNumeral: option.pairNumeral,
    pairQuantity: option.pairQuantity,
  }));
  const correctIndex = options.findIndex((option) => option.id === correctOptionId);
  pushRecent(memory.recentAnswerPositions, correctIndex, RECENT_POSITIONS_LIMIT);
  return { options, correctOptionId };
}

function buildWordOptions(target: number, memory: GroundLessonMemory) {
  const distractors = sampleDistinct([1, 2, 3, 4, 5], 2, [target]);
  const correctPosition = chooseCorrectPosition(memory);
  const ordered = new Array<number>(3);
  ordered[correctPosition] = target;
  const remainingPositions = [0, 1, 2].filter((position) => position !== correctPosition);
  remainingPositions.forEach((position, index) => {
    ordered[position] = distractors[index]!;
  });
  pushRecent(memory.recentAnswerPositions, correctPosition, RECENT_POSITIONS_LIMIT);
  return ordered.map((value, index) => ({
    id: `word-${target}-${index}-${value}`,
    kind: "word" as const,
    word: toGroundWord(value),
  }));
}

function buildWordPairOptions(target: number, memory: GroundLessonMemory) {
  const wrongNumbers = sampleDistinct([1, 2, 3, 4, 5], 2, [target]);
  const candidates = shuffle([
    { pairNumeral: target, pairWord: toGroundWord(target) },
    { pairNumeral: wrongNumbers[0]!, pairWord: toGroundWord(target) },
    { pairNumeral: target, pairWord: toGroundWord(wrongNumbers[1]!) },
  ]);
  const correctOptionId = `pair-word-${target}-${target}`;
  const options = candidates.map((option, index) => ({
    id:
      option.pairNumeral === target && option.pairWord === toGroundWord(target)
        ? correctOptionId
        : `pair-word-${index}-${option.pairNumeral}-${option.pairWord}`,
    kind: "pair" as const,
    pairNumeral: option.pairNumeral,
    pairWord: option.pairWord,
  }));
  const correctIndex = options.findIndex((option) => option.id === correctOptionId);
  pushRecent(memory.recentAnswerPositions, correctIndex, RECENT_POSITIONS_LIMIT);
  return { options, correctOptionId };
}

export function resetPrepWeek1TaskSessionState() {
  lessonMemory.clear();
}

export function createGroundNumberRecognitionTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const promptType = pickPromptType(memory, ["number_to_numeral"]);
  // The number is only spoken (showing it would give the answer), so the screen says to listen.
  const prompt = "Listen, then tap the number you hear.";
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, promptType, RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:number");

  return {
    kind: "groundMatch",
    prompt,
    speakText: `Tap number ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-number-card",
    promptType,
    shownNumeral: target,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Yes — that is ${target}.`,
      wrong: "Say the number out loud, then find the one that matches.",
    },
  };
}

export function createGroundCollectTask(lessonId: string): GroundCollectTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  recordGameKind(memory, "groundCollect");
  memory.taskCounter += 1;

  const prompts = [
    `Collect ${target} ${collectLabel(objectType, target)}.`,
    `Tap ${target} ${collectLabel(objectType, target)}.`,
    `Feed Numbot ${target} ${collectLabel(objectType, target)}.`,
  ];
  const prompt =
    objectType === "energy_orbs" || objectType === "robot_tokens"
      ? prompts[2]!
      : prompts[randInt(0, 1)]!;

  return {
    kind: "groundCollect",
    prompt,
    speakText:
      objectType === "energy_orbs" || objectType === "robot_tokens"
        ? `Feed Numbot ${numberWord(target)} ${collectLabel(objectType, target)}.`
        : `Tap ${numberWord(target)} ${collectLabel(objectType, target)}.`,
    targetNumber: target,
    objectType,
    totalObjects: 5,
    feedback: {
      correct: "Great counting!",
      wrong: "One tap for each object.",
    },
  };
}

export function createGroundBuildTask(lessonId: string): GroundBuildTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  recordGameKind(memory, "groundBuild");
  memory.taskCounter += 1;

  return {
    kind: "groundBuild",
    // The ten-frame always draws plain counters, whatever the object.
    prompt: `Build ${target} ${target === 1 ? "counter" : "counters"}.`,
    speakText: `Build ${numberWord(target)} ${target === 1 ? "counter" : "counters"}.`,
    targetNumber: target,
    objectType,
    feedback: {
      correct: "Nice work!",
      wrong: `Count as you build, and stop at ${target}.`,
    },
  };
}

export function createGroundQuantityMatchTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const promptType = pickPromptType(memory, ["numeral_to_group", "group_to_numeral", "number_to_objects"]);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  pushRecent(memory.recentPrompts, promptType, RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:quantity");

  if (promptType === "group_to_numeral") {
    const options = buildNumeralOptions(target, memory);
    return {
      kind: "groundMatch",
      prompt: `How many ${objectLabel(objectType)}?`,
      speakText: `How many ${objectLabel(objectType)} are there?`,
      targetNumber: target,
      visualType: "ground-quantity-card",
      promptType,
      objectType,
      shownQuantity: target,
      options,
      correctOptionId: options.find((option) => option.numeral === target)!.id,
      feedback: {
        correct: `Correct — there ${target === 1 ? "is" : "are"} ${target}.`,
        wrong: "Count each object carefully.",
      },
    };
  }

  const options = buildQuantityOptions(target, objectType, memory);
  return {
    kind: "groundMatch",
    prompt:
      promptType === "numeral_to_group"
        ? `Which group shows ${target}?`
        : `Match number ${target}.`,
    speakText:
      promptType === "numeral_to_group"
        ? `Which group shows ${numberWord(target)}?`
        : `Match number ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-quantity-card",
    promptType,
    objectType,
    shownNumeral: target,
    options,
    correctOptionId: options.find((option) => option.quantity === target)!.id,
    feedback: {
      correct: `Correct — there ${target === 1 ? "is" : "are"} ${target}.`,
      wrong: "Count each object carefully.",
    },
  };
}

export function createGroundFluencyMatchTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const promptType = pickPromptType(memory, ["numeral_to_group", "group_to_numeral", "match_pair"]);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  pushRecent(memory.recentPrompts, promptType, RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:fluency");

  if (promptType === "match_pair") {
    const { options, correctOptionId } = buildPairOptions(target, objectType, memory);
    return {
      kind: "groundMatch",
      prompt: "Which pair matches?",
      speakText: "Which pair matches?",
      targetNumber: target,
      visualType: "ground-flash-match-card",
      promptType,
      objectType,
      options,
      correctOptionId,
      feedback: {
        correct: "Great matching!",
        wrong: "Count the group, then choose the number.",
      },
    };
  }

  if (promptType === "group_to_numeral") {
    const options = buildNumeralOptions(target, memory);
    return {
      kind: "groundMatch",
      prompt: "Find the matching number.",
      speakText: "Find the matching number.",
      targetNumber: target,
      visualType: "ground-flash-match-card",
      promptType,
      objectType,
      shownQuantity: target,
      options,
      correctOptionId: options.find((option) => option.numeral === target)!.id,
      feedback: {
        correct: "Great matching!",
        wrong: "Count the group, then choose the number.",
      },
    };
  }

  const options = buildQuantityOptions(target, objectType, memory);
  return {
    kind: "groundMatch",
    prompt: "Find the matching group.",
    speakText: "Find the matching group.",
    targetNumber: target,
    visualType: "ground-flash-match-card",
    promptType,
    objectType,
    shownNumeral: target,
    options,
    correctOptionId: options.find((option) => option.quantity === target)!.id,
    feedback: {
      correct: "Great matching!",
      wrong: "Count the group, then choose the number.",
    },
  };
}

export function createGroundFlashRecognitionTask(lessonId: string): GroundFlashTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const options = buildNumeralOptions(target, memory).map((option) => ({
    id: option.id,
    numeral: option.numeral!,
  }));
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  recordGameKind(memory, "groundFlash");
  memory.taskCounter += 1;

  return {
    kind: "groundFlash",
    prompt: "Look quickly. How many?",
    speakText: "Look quickly. How many?",
    targetNumber: target,
    objectType,
    revealMs: 1200,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: "Great spotting!",
      wrong: "Look for small groups you know, then put them together.",
    },
  };
}

export function createGroundTapCountTask(lessonId: string): GroundTapCountTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const options = buildNumeralChoiceOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundTapCount");

  const prompts = [
    `Tap and count the ${objectLabel(objectType)}.`,
    `Count each ${objectLabel(objectType).replace(/s$/, "")}.`,
    `Tap each ${objectLabel(objectType).replace(/s$/, "")} once.`,
  ];

  return {
    kind: "groundTapCount",
    prompt: prompts[randInt(0, prompts.length - 1)]!,
    speakText: `Tap and count the ${objectLabel(objectType)}.`,
    targetNumber: target,
    objectType,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Correct — you counted ${target}.`,
      wrong: "Tap each object once, then choose.",
    },
  };
}

export function createGroundMoveToCountTask(lessonId: string): GroundMoveCountTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const options = buildNumeralChoiceOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMoveCount");

  return {
    kind: "groundMoveCount",
    prompt: "Tap each one to move it across, then count.",
    speakText: `Tap each ${objectLabel(objectType).replace(/s$/, "")} to move it across, then count.`,
    targetNumber: target,
    objectType,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Great — you moved and counted ${target}.`,
      wrong: "Move each one, then count.",
    },
  };
}

export function createGroundFeedNumbotTask(lessonId: string): GroundFeedTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = randInt(0, 1) === 0 ? "energy_orbs" : "robot_tokens";
  const totalObjects = target < 5 && randInt(0, 1) === 0 ? 5 : target;
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundFeed");

  return {
    kind: "groundFeed",
    prompt: `Feed Numbot ${target} ${collectLabel(objectType, target)}.`,
    speakText: `Feed Numbot ${numberWord(target)} ${collectLabel(objectType, target)}.`,
    targetNumber: target,
    objectType,
    totalObjects,
    feedback: {
      correct: `Correct — Numbot got ${target} ${collectLabel(objectType, target)}.`,
      wrong: "Count carefully, then feed Numbot.",
    },
  };
}

export function createGroundCountAndChooseTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  pushRecent(memory.recentPrompts, "group_to_numeral", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:countChoose");

  return {
    kind: "groundMatch",
    prompt: `How many ${objectLabel(objectType)}?`,
    speakText: `How many ${objectLabel(objectType)} are there?`,
    targetNumber: target,
    visualType: "ground-quantity-card",
    promptType: "group_to_numeral",
    objectType,
    shownQuantity: target,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Yes — there ${target === 1 ? "is" : "are"} ${target}.`,
      wrong: "Count slowly.",
    },
  };
}

export function createGroundSoundCountTask(lessonId: string): GroundSoundCountTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildNumeralChoiceOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundSoundCount");

  return {
    kind: "groundSoundCount",
    prompt: "Listen and choose the number.",
    speakText: "Listen and choose the number.",
    targetNumber: target,
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: "Great listening!",
      wrong: "Count one for each sound you hear.",
    },
  };
}

export function createGroundBuildCollectionTask(lessonId: string): GroundBuildTask {
  const task = createGroundBuildTask(lessonId);
  return {
    ...task,
    prompt: `Build ${task.targetNumber}.`,
    speakText: `Build ${numberWord(task.targetNumber)}.`,
    feedback: {
      correct: `Yes — you built ${task.targetNumber}.`,
      wrong: "Count each one as you build, and stop at the number.",
    },
  };
}

export function createGroundQuickRecountTask(lessonId: string): GroundFlashTask {
  const task = createGroundFlashRecognitionTask(lessonId);
  return {
    ...task,
    prompt: "Count them. How many?",
    speakText: "Count them. How many?",
    revealMs: 1600,
    feedback: {
      correct: "Nice quick count!",
      wrong: "Look for small groups you know, then put them together.",
    },
  };
}

export function createGroundListenAndTapTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "number_to_numeral", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:listenTap");

  return {
    kind: "groundMatch",
    prompt: "Listen and tap the number.",
    speakText: `Tap number ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-number-card",
    promptType: "number_to_numeral",
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Yes — that is ${numberWord(target)}.`,
      wrong: `Listen for ${numberWord(target)}, then find it.`,
    },
  };
}

export function createGroundHearQuantityTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const options = buildQuantityOptions(target, objectType, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  pushRecent(memory.recentPrompts, "numeral_to_group", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:hearQuantity");

  return {
    kind: "groundMatch",
    prompt: "Listen. Which group matches?",
    speakText: `Which group shows ${numberWord(target)}?`,
    targetNumber: target,
    visualType: "ground-quantity-card",
    promptType: "numeral_to_group",
    objectType,
    options,
    correctOptionId: options.find((option) => option.quantity === target)!.id,
    feedback: {
      correct: `Correct — ${numberWord(target)} matches ${target} ${target === 1 ? "object" : "objects"}.`,
      wrong: "Count the objects, then match them to the number you hear.",
    },
  };
}

export function createGroundNumberMemoryTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "number_to_numeral", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:numberMemory");

  return {
    kind: "groundMatch",
    prompt: "Find the number Numbot said.",
    speakText: `Find number ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-number-card",
    promptType: "number_to_numeral",
    helperVariant: "memory",
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: "Great listening!",
      wrong: `Numbot said ${numberWord(target)}. Find the number ${numberWord(target)}.`,
    },
  };
}

export function createGroundSpeakBubbleMatchTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const useQuantity = randInt(0, 1) === 0;
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:speakBubble");

  if (useQuantity) {
    const options = buildQuantityOptions(target, objectType, memory);
    return {
      kind: "groundMatch",
      prompt: "Listen, then tap the group with that many.",
      speakText: `Find ${numberWord(target)}.`,
      targetNumber: target,
      visualType: "ground-quantity-card",
      promptType: "numeral_to_group",
      helperVariant: "speech_bubble",
      objectType,
      options,
      correctOptionId: options.find((option) => option.quantity === target)!.id,
      feedback: {
        correct: "Nice match!",
        wrong: "Say the number out loud, then find the one that matches.",
      },
    };
  }

  const options = buildNumeralOptions(target, memory);
  return {
    kind: "groundMatch",
    prompt: "Listen, then tap the number you hear.",
    speakText: `Find ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-number-card",
    promptType: "number_to_numeral",
    helperVariant: "speech_bubble",
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: "Nice match!",
      wrong: "Say the number out loud, then find the one that matches.",
    },
  };
}

export function createGroundNumbotSaysTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "number_to_numeral", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:numbotSays");

  return {
    kind: "groundMatch",
    prompt: "Listen to Numbot, then tap the number you hear.",
    speakText: `Numbot says tap ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-number-card",
    promptType: "number_to_numeral",
    helperVariant: "numbot",
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Numbot is happy — that is ${target}!`,
      wrong: "Say Numbot's number out loud, then find the one that matches.",
    },
  };
}

export function createGroundThreeWayMatchTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const objectType = pickObjectType(memory);
  const { options, correctOptionId } = buildPairOptions(target, objectType, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentObjects, objectType, RECENT_OBJECTS_LIMIT);
  pushRecent(memory.recentPrompts, "match_pair", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:threeWay");

  return {
    kind: "groundMatch",
    prompt: "Which pair matches the number?",
    speakText: `Find the pair for ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-flash-match-card",
    promptType: "match_pair",
    objectType,
    options,
    correctOptionId,
    feedback: {
      correct: `Correct — ${numberWord(target)}, ${target} and ${target} ${countLabel(objectType, target)} match.`,
      wrong: `Find the pair where the number and ${objectLabel(objectType)} are the same.`,
    },
  };
}

export function createGroundQuickAudioFluencyTask(lessonId: string): PracticeTask {
  const memory = getMemory(lessonId);
  const useQuantity = randInt(0, 1) === 0;
  if (useQuantity) {
    return createGroundHearQuantityTask(lessonId);
  }
  const target = pickTarget(memory);
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "number_to_numeral", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:quickAudio");

  return {
    kind: "groundMatch",
    prompt: "What number did you hear?",
    speakText: `Find ${numberWord(target)}.`,
    targetNumber: target,
    visualType: "ground-number-card",
    promptType: "number_to_numeral",
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `You found ${numberWord(target)}!`,
      wrong: "Say the number out loud, then find the one that matches.",
    },
  };
}

export function createGroundWordAudioMatchTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildWordOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "word_audio_match", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:wordAudio");

  return {
    kind: "groundMatch",
    prompt: "Listen and find the word.",
    speakText: `Listen and find the word ${numberWord(target)}.`,
    targetNumber: target,
    targetNumberName: toGroundWord(target),
    visualType: "ground-number-card",
    promptType: "word_audio_match",
    options,
    correctOptionId: options.find((option) => option.word === toGroundWord(target))!.id,
    feedback: {
      correct: `Yes — that word says ${numberWord(target)}.`,
      wrong: `Find the word Numbot said.`,
    },
  };
}

export function createGroundNumeralToWordTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildWordOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "numeral_to_word", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:numeralWord");

  return {
    kind: "groundMatch",
    prompt: "Match the number.",
    speakText: "Find the word for this number.",
    targetNumber: target,
    targetNumberName: toGroundWord(target),
    visualType: "ground-number-card",
    promptType: "numeral_to_word",
    shownNumeral: target,
    options,
    correctOptionId: options.find((option) => option.word === toGroundWord(target))!.id,
    feedback: {
      correct: `Correct — ${numberWord(target)} matches ${target}.`,
      wrong: "Look at the number, then find its word.",
    },
  };
}

export function createGroundWordToNumeralTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const options = buildNumeralOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "word_to_numeral", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:wordNumeral");

  return {
    kind: "groundMatch",
    prompt: "Find the number.",
    speakText: `This word is ${numberWord(target)}. Find number ${numberWord(target)}.`,
    targetNumber: target,
    targetNumberName: toGroundWord(target),
    visualType: "ground-number-card",
    promptType: "word_to_numeral",
    shownWord: toGroundWord(target),
    options,
    correctOptionId: options.find((option) => option.numeral === target)!.id,
    feedback: {
      correct: `Correct — ${numberWord(target)} matches ${target}.`,
      wrong: `Look for number ${numberWord(target)}.`,
    },
  };
}

export function createGroundThreeWayWordMatchTask(lessonId: string): GroundMatchTask {
  const memory = getMemory(lessonId);
  const target = pickTarget(memory);
  const { options, correctOptionId } = buildWordPairOptions(target, memory);
  pushRecent(memory.recentTargets, target, RECENT_TARGETS_LIMIT);
  pushRecent(memory.recentPrompts, "word_pair_match", RECENT_PROMPTS_LIMIT);
  memory.taskCounter += 1;
  recordGameKind(memory, "groundMatch:threeWayWord");

  return {
    kind: "groundMatch",
    prompt: "Which pair matches?",
    speakText: `Find the pair for ${numberWord(target)}.`,
    targetNumber: target,
    targetNumberName: toGroundWord(target),
    visualType: "ground-flash-match-card",
    promptType: "word_pair_match",
    options,
    correctOptionId,
    feedback: {
      correct: "Nice match!",
      wrong: "Say the number out loud, then find the one that matches.",
    },
  };
}

export function generatePrepWeek1Task(
  lessonId: string,
  difficulty: Difficulty = "easy"
): PracticeTask {
  void difficulty;
  if (lessonId !== "y0-w1-l1" && lessonId !== "y0-w1-l2" && lessonId !== "y0-w1-l3") {
    return createGroundNumberRecognitionTask("y0-w1-l1");
  }

  if (lessonId === "y0-w1-l2") {
    return generatePrepWeek1Lesson2Task(lessonId);
  }
  if (lessonId === "y0-w1-l3") {
    return generatePrepWeek1Lesson3Task(lessonId);
  }

  const memory = getMemory(lessonId);
  const pool = poolPattern[memory.poolCursor % poolPattern.length]!;
  memory.poolCursor += 1;

  if (pool === "A") {
    const mode = avoidRecentGameKind(memory, ["groundMatch:number", "groundBuild"]);
    return mode === "groundBuild"
      ? createGroundBuildTask(lessonId)
      : createGroundNumberRecognitionTask(lessonId);
  }

  if (pool === "B") {
    const mode = avoidRecentGameKind(memory, ["groundMatch:quantity", "groundCollect"]);
    return mode === "groundCollect"
      ? createGroundCollectTask(lessonId)
      : createGroundQuantityMatchTask(lessonId);
  }

  const mode = avoidRecentGameKind(memory, ["groundMatch:fluency", "groundFlash"]);
  return mode === "groundFlash"
    ? createGroundFlashRecognitionTask(lessonId)
    : createGroundFluencyMatchTask(lessonId);
}

export function generatePrepWeek1Lesson2Task(lessonId: string): PracticeTask {
  const memory = getMemory(lessonId);
  const pool = lesson2PoolPattern[memory.poolCursor % lesson2PoolPattern.length]!;
  memory.poolCursor += 1;

  switch (pool) {
    case "A":
      return createGroundTapCountTask(lessonId);
    case "B":
      return createGroundMoveToCountTask(lessonId);
    case "C":
      return createGroundFeedNumbotTask(lessonId);
    case "D":
      return createGroundCountAndChooseTask(lessonId);
    case "E":
      return createGroundSoundCountTask(lessonId);
    case "F":
      return createGroundBuildCollectionTask(lessonId);
    case "G":
      return createGroundQuickRecountTask(lessonId);
    default:
      return createGroundTapCountTask(lessonId);
  }
}

export function generatePrepWeek1Lesson3Task(lessonId: string): PracticeTask {
  const memory = getMemory(lessonId);
  const pool = lesson3PoolPattern[memory.poolCursor % lesson3PoolPattern.length]!;
  memory.poolCursor += 1;

  switch (pool) {
    case "A":
      return createGroundListenAndTapTask(lessonId);
    case "B":
      return createGroundHearQuantityTask(lessonId);
    case "C":
      return createGroundNumberMemoryTask(lessonId);
    case "D": {
      if (randInt(1, 4) === 1) {
        return createGroundSpeakBubbleMatchTask(lessonId);
      }
      const wordMode = avoidRecentGameKind(memory, [
        "groundMatch:wordAudio",
        "groundMatch:numeralWord",
        "groundMatch:wordNumeral",
        "groundMatch:threeWayWord",
      ]);
      if (wordMode === "groundMatch:numeralWord") {
        return createGroundNumeralToWordTask(lessonId);
      }
      if (wordMode === "groundMatch:wordNumeral") {
        return createGroundWordToNumeralTask(lessonId);
      }
      if (wordMode === "groundMatch:threeWayWord") {
        return createGroundThreeWayWordMatchTask(lessonId);
      }
      return createGroundWordAudioMatchTask(lessonId);
    }
    case "E":
      return createGroundNumbotSaysTask(lessonId);
    case "F":
      return createGroundThreeWayMatchTask(lessonId);
    case "G":
      return createGroundQuickAudioFluencyTask(lessonId);
    default:
      return createGroundListenAndTapTask(lessonId);
  }
}
