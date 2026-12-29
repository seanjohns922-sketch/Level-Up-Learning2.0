// Number Nexus, Ground to Level 3. Ground and Level 1 lessons are interactive components
// (components/TaskRenderer.tsx and components/PracticeRunner.tsx); Level 2 and 3 lessons, and some
// Ground to Level 2 weekly quiz questions, are worked on a hands-on board before the answer (the
// app's own lib/*-hands-on.ts decide which). The weekly quizzes are mcq / typed questions with a
// quiz picture. Pictures from both sides are mapped into shared families, and each task lists the
// answer steps the app marks, so a quiz question can be compared with what its lesson does.
// Verified against the components on 29 Dec 2026. A Ground or Level 1 lesson kind missing here
// fails the check, so a new kind cannot slip past unclassified.
import type { Year2QuestionData } from "@/data/activities/year2/lessonEngine";
import { groundQuizHandsOn, isTouchCountTask } from "@/lib/ground-hands-on";
import { level1QuizHandsOn } from "@/lib/level1-hands-on";
import { level2Answer, level2HandsOn, quizMoneyValues } from "@/lib/level2-hands-on";
import { level3HandsOn, level3Typed } from "@/lib/level3-hands-on";
import type { AnswerForm, Item } from "@/scripts/content-guards/types";

/** What the child sees. */
type Picture =
  | "objects" // a collection of counters, objects or dots to count or compare
  | "number track" // numbers in order with a gap (number train, stepping stones, podium)
  | "part-whole" // a part-part-whole diagram or a two-part build
  | "change" // objects arriving or leaving (mats, carts, take-away zones)
  | "equal groups" // counters shared or grouped into plates, boxes, rows or arrays
  | "bar model"
  | "repeating pattern"
  | "place value blocks"
  | "number line"
  | "number chart"
  | "money"
  | "sound"
  | "fraction model" // shaded shapes or sets showing a fraction
  | "price list" // a shopping list or receipt
  | "numerals and words"; // numerals, number words, equations or story text with no picture

type LegacyTask = { rep: Picture; form: AnswerForm[] };
const task = (rep: Picture, ...form: AnswerForm[]): LegacyTask => ({ rep, form });

// Picture names used by the session quiz builder (app/session/page.tsx) and the Level 2–3 lesson
// engine for the same picture. Names not listed keep their own name.
const PICTURES: Record<string, Picture> = {
  jump_line: "number line",
  integer_number_line: "number line",
  fraction_number_line: "number line",
  number_line_place: "number line",
  arrays: "equal groups",
  array: "equal groups",
  equal_groups: "equal groups",
  division_groups: "equal groups",
  division_build_groups: "equal groups",
  australian_money: "money",
  shopping_list: "price list",
  receipt: "price list",
  fraction: "fraction model",
  area_model_select: "fraction model",
  set_model_select: "fraction model",
  build_the_whole: "fraction model",
  equivalent_fraction_build: "fraction model",
  mab: "place value blocks",
  place_value_builder: "place value blocks",
  ground_quiz_collection: "objects",
  ground_quiz_sequence: "number track",
  ground_quiz_part_whole: "part-whole",
  ground_quiz_change: "change",
  ground_quiz_share: "equal groups",
  ground_quiz_pattern: "repeating pattern",
  dots: "objects",
  rows: "equal groups",
  collection_change: "change",
  part_whole: "part-whole",
  place_value: "place value blocks",
  number_line: "number line",
  number_chart: "number chart",
  money: "money",
  repeating_pattern: "repeating pattern",
};

// Fixed kinds: the picture and the answer steps the component marks (final step last).
const LEGACY_TASKS: Record<string, LegacyTask> = {
  // Ground
  groundHunt: task("numerals and words", "choice"),
  groundCollect: task("objects", "build"),
  groundFeed: task("objects", "build"),
  groundGrowingCount: task("objects", "choice"),
  groundMoveCount: task("objects", "build", "choice"),
  groundSequence: task("number track", "choice"),
  groundSoundCount: task("sound", "choice"),
  groundTapCount: task("objects", "build", "choice"),
  // Level 1
  addDots: task("part-whole", "build", "typed"),
  arrayBuilder: task("equal groups", "build", "typed"),
  audioPick: task("numerals and words", "choice"),
  barGroupModel: task("bar model", "typed"),
  barModel: task("bar model", "build", "typed"),
  buildGroupsSkipCount: task("equal groups", "build", "typed"),
  buildStory: task("change", "build", "typed"),
  chartFill: task("number chart", "build"),
  chooseSkipCount: task("equal groups", "choice"),
  compareBars: task("objects", "build", "typed"),
  countCircle: task("objects", "build"),
  countObjects: task("objects", "typed"),
  equalGroups: task("equal groups", "build"),
  equalGroupsMcq: task("equal groups", "choice"),
  fillTheJar: task("objects", "build"),
  funGames: task("numerals and words", "choice"),
  groupBoxes: task("equal groups", "build"),
  groupBoxesInput: task("equal groups", "build", "typed"),
  groupBoxesTap: task("equal groups", "build"),
  groupCountVisual: task("equal groups", "typed"),
  groupGrabBags: task("equal groups", "build"),
  groupingEstimate: task("objects", "build", "typed"),
  groupStory: task("equal groups", "typed"),
  howManyGroups: task("equal groups", "build", "typed"),
  howManyGroupsStory: task("equal groups", "typed"),
  mabBuild: task("place value blocks", "build"),
  mabTrade: task("place value blocks", "build", "typed"),
  matchPairs: task("numerals and words", "choice"),
  mentalAdd: task("numerals and words", "typed"),
  mentalSubtract: task("numerals and words", "typed"),
  missingGroupCount: task("equal groups", "typed"),
  missingGroupSize: task("equal groups", "typed"),
  missingOperation: task("numerals and words", "choice"),
  mixedReviewSprint: task("numerals and words", "choice"),
  moneyAddPrices: task("money", "typed"),
  moneyChangeUp: task("money", "build", "typed"),
  moneyEnough: task("money", "choice"),
  moneyHowMuchMore: task("money", "build", "typed"),
  moneyMakeAmount: task("money", "build"),
  numberHunt: task("numerals and words", "choice"),
  numberLadder: task("number line", "number-line"),
  numberLineJump: task("number line", "number-line"),
  numberLineTap: task("number line", "number-line"),
  order3: task("number track", "order"),
  packBoxes: task("equal groups", "build"),
  partitionTwoWays: task("numerals and words", "choice"),
  placeValueDice: task("place value blocks", "build"),
  shareDeal: task("equal groups", "build", "choice", "typed"),
  shareDrag: task("equal groups", "build", "choice", "typed"),
  shareFair: task("equal groups", "choice"),
  skipCountNext: task("numerals and words", "typed"),
  splitStepper: task("place value blocks", "build"),
  storyOpChoice: task("numerals and words", "choice"),
  strategyChoice: task("numerals and words", "choice", "typed"),
  subtractBar: task("bar model", "typed"),
  subtractMissingPart: task("part-whole", "typed"),
  subtractMoveToTaken: task("change", "build"),
  subtractTakeAway: task("change", "build", "typed"),
  tapGroupsSkipCount: task("equal groups", "typed"),
  tensOnesMcq: task("numerals and words", "choice"),
  // Its boosters reuse other lesson kinds; its own marked steps are yes/no then a choice.
  targetedRevision: task("numerals and words", "choice"),
  twoMats: task("change", "build", "typed"),
  twoStepGrouping: task("equal groups", "typed"),
  typeNumber: task("numerals and words", "typed"),
  whatHappened: task("change", "choice", "typed"),
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

// Kinds whose picture or answer steps depend on their mode.
function modalTask(item: Item): LegacyTask | undefined {
  const mode = text(item.mode);
  switch (item.kind) {
    case "groundBuild":
      return task(item.buildMode === "split" ? "part-whole" : "objects", "build");
    case "groundFlash":
      return task(item.revealType === "numeral" ? "numerals and words" : "objects", "choice");
    case "groundMatch": {
      // Quantity cards show objects; numeral, word and audio cards do not. Some are touch-counted first.
      const picture: Picture = /quantity|flash|pattern/.test(text(item.visualType)) || item.shownQuantity != null ? "objects" : "numerals and words";
      return isTouchCountTask(item as Parameters<typeof isTouchCountTask>[0]) ? task(picture, "build", "choice") : task(picture, "choice");
    }
    case "groundCompare":
      if (item.comparisonType === "order") return task("objects", "order");
      return task("objects", "build", "choice");
    case "groundOrderTap":
      // Without a uiMode and with a start stone it is a hop track; otherwise numerals go in order.
      return !item.uiMode && item.startNumber != null && Array.isArray(item.pathNumerals) ? task("number line", "number-line") : task("number track", "order");
    case "groundFoundation": {
      const countCheck: AnswerForm[] = item.countCheck ? ["choice"] : [];
      if (mode === "add_to" || mode === "take_away") return task("change", "build", ...countCheck);
      if (mode === "which_change") return task("change", "choice");
      if (mode === "equal_share" || mode === "equal_group") return task("equal groups", "build", ...countCheck);
      if (mode === "identify_pattern" || mode === "continue_pattern") return task("repeating pattern", "choice");
      if (mode === "create_pattern") return task("repeating pattern", "build");
      return undefined;
    }
    case "ppw":
      return mode === "build" ? task("part-whole", "build") : task("part-whole", "typed");
    case "repeatingPattern":
      return task("repeating pattern", mode === "identify_unit" ? "choice" : "build");
    case "storySolve":
      // Choosing add or take away (when asked) stays a choice; the answer is typed.
      return task(Array.isArray(item.moneyItems) ? "money" : "numerals and words", ...(item.requireOpChoice ? ["choice" as const] : []), "typed");
    case "mcq":
      return task(item.groupPicture ? "equal groups" : "numerals and words", "choice");
    default:
      return undefined;
  }
}

/** A Ground or Level 1 lesson task's picture family and answer steps ("build+typed"). */
export function legacyNumberTask(item: Item): { rep: string; form: string } {
  const known = modalTask(item) ?? LEGACY_TASKS[text(item.kind)];
  if (!known) return { rep: `unclassified lesson kind ${text(item.kind) || "(none)"}`, form: "unclassified" };
  return { rep: known.rep, form: known.form.join("+") };
}

/** The shared picture family for a picture or lesson-engine name (unlisted names stay as they are). */
export const pictureFamily = (name: string) => PICTURES[name] ?? name;

// The hands-on boards the quiz screen shows in place of some Ground to Level 2 quiz pictures
// (app/session/page.tsx), with the picture the board draws and whether it gives the answer itself.
type Board = { board: AnswerForm; picture?: Picture; ownsAnswer?: boolean };
const GROUND_QUIZ_BOARDS: Record<string, Board> = {
  touch: { board: "build" },
  act: { board: "build" },
  pair: { board: "build" },
  hop: { board: "number-line", picture: "number line" },
  pattern: { board: "build", ownsAnswer: true },
  podium: { board: "order", picture: "number track", ownsAnswer: true },
};
const LEVEL1_QUIZ_BOARDS: Record<string, Board> = {
  split: { board: "build", picture: "place value blocks" },
  jump: { board: "number-line", picture: "number line" },
  join: { board: "build", picture: "change" },
  takeAway: { board: "build", picture: "change" },
  share: { board: "build", picture: "equal groups" },
  group: { board: "build", picture: "equal groups" },
  array: { board: "build", picture: "equal groups" },
};

function quizBoard(item: Item, level: number): Board | undefined {
  if (level === 0) return GROUND_QUIZ_BOARDS[groundQuizHandsOn(item as Parameters<typeof groundQuizHandsOn>[0]) ?? ""];
  if (level === 1) return LEVEL1_QUIZ_BOARDS[level1QuizHandsOn(item as Parameters<typeof level1QuizHandsOn>[0]) ?? ""];
  if (level === 2 && quizMoneyValues(item as Parameters<typeof quizMoneyValues>[0])) return { board: "build", picture: "money" };
  return undefined;
}

/** A weekly quiz question's picture family and answer steps (Ground to Level 6), boards included. */
export function numberQuizQuestion(item: Item, task: Item, level: number, ownForm: string): { rep: string; form: string } {
  const visual = task.visual && typeof task.visual === "object" ? (task.visual as Item) : null;
  const picture = visual ? pictureFamily(text(visual.type)) : "numerals and words";
  const board = quizBoard(item, level);
  if (!board) return { rep: picture, form: ownForm };
  return { rep: board.picture ?? picture, form: board.ownsAnswer ? board.board : `${board.board}+${ownForm}` };
}

/** A Level 2 or 3 lesson task's answer steps when the app works it on a hands-on board first. */
export function handsOnLessonSteps(item: Item, level: number, lessonId: string): string | null {
  const question = item as unknown as Year2QuestionData;
  if (level === 2) {
    const plan = level2HandsOn(lessonId, question);
    if (!plan) return null;
    const answer = level2Answer(plan, question).type;
    return answer === "board" ? "build" : `build+${answer === "choice" ? "choice" : "typed"}`;
  }
  if (level === 3) {
    const plan = level3HandsOn(lessonId, question);
    if (!plan) return null;
    if (level3Typed(plan)) return "build+typed";
    return "response" in plan && plan.response.type === "choice" ? "build+choice" : "build";
  }
  return null;
}
