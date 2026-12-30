// What a lesson task or quiz question asks, how it shows it, and how the child answers, read from the
// generated data. One adapter per realm family. Lessons and quizzes go through the same adapter, so a
// quiz question can be compared with what its source lesson actually produces.
//
//   kind  — the task kind, mode or template (the question type the child meets)
//   rep   — the visual or card the question is shown on ("text" when there is none)
//   form  — how the child answers: typed, choice, number-line placement, drag/build, ordering...
import { handsOnLessonSteps, legacyNumberTask, numberQuizQuestion, pictureFamily } from "@/scripts/content-guards/number-nexus";
import type { AnswerForm, Draw, Item, Realm } from "@/scripts/content-guards/types";

/** `form` may list several steps ("build+typed"): a lesson practises each of them. */
export type Features = { kind: string; rep: string; form: string };

/** Marks an axis a realm cannot compare (its quiz vocabulary differs from its lessons'). */
export const UNCOMPARED = "";

const isItem = (value: unknown): value is Item => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value : "");

/** The task a child actually answers: quiz wrappers carry the lesson task inside them. */
export function unwrap(item: Item): Item {
  if (item.kind === "practiceTask" && isItem(item.practiceTask)) return item.practiceTask;
  if (item.kind === "patternPeaksQuestion" && isItem(item.question)) return item.question;
  if (item.kind === "lessonActivity" && isItem(item.questionData)) return item.questionData;
  return item;
}

// ---------- Representation ----------
const VISUAL_KEY = /^(visual|[a-z0-9]+Visual)$/;
const VISUAL_NAME_KEYS = ["type", "kind", "diagram", "task", "mode"] as const;

function visualName(visual: Item) {
  for (const key of VISUAL_NAME_KEYS) if (typeof visual[key] === "string" && visual[key]) return visual[key] as string;
  return Object.keys(visual).filter((key) => key !== "title" && key !== "caption").sort().join("+");
}

/** Every visual on the task, e.g. "expression_flow" or "measurement_year7_panel:triangle". */
export function visualsOf(task: Item): string[] {
  const names: string[] = [];
  for (const [key, value] of Object.entries(task)) {
    if (!VISUAL_KEY.test(key) || !isItem(value)) continue;
    const name = visualName(value);
    const detail = typeof value.task === "string" && name !== value.task ? `:${value.task}` : "";
    names.push(`${name}${detail}`);
  }
  return names.sort();
}

// ---------- Answer form ----------
const ORDER_KEYS = ["correctOrderIds", "correctOrder", "orderIds"];
const BUILD_KEYS = ["placements", "targetCells", "validSolutions", "expectedCells", "buildPalette", "buildFaces", "answerCells", "palette", "build", "place", "sorter", "seedCells"];
const CHOICE_KEYS = ["options", "textOptions", "figureOptions", "netOptions", "routeOptions", "displayOptions", "unitOptions", "choices"];
const TYPED_KIND = /^(typed|typed_response|typeNumber|numeric_input)$/;
const CHOICE_KIND = /^(mcq|multiple_choice|audio|audioPick|yes_no|equivalent_fraction_yes_no)$/;
const PLACE_KIND = /^(number_line|number_line_place|numberLineTap|numberLineJump)$/;
const ORDER_KIND = /^(number_order|benchmark_sort|order3|.*[Ss]ort)$/;

const hasAny = (task: Item, keys: readonly string[]) => keys.some((key) => task[key] !== undefined && task[key] !== null);
const nonEmptyList = (value: unknown) => Array.isArray(value) && value.length > 0;

/** How the child answers, read from the task's structure (the same rule for lessons and quizzes). */
export function answerFormOf(task: Item): AnswerForm {
  const kind = text(task.kind);
  if (TYPED_KIND.test(kind)) return "typed";
  if (PLACE_KIND.test(kind)) return "number-line";
  if (ORDER_KIND.test(kind)) return "order";
  if (CHOICE_KIND.test(kind)) return "choice";
  if (task.scene === "intro" || kind.endsWith("Intro")) return "none";
  if (hasAny(task, ORDER_KEYS)) return "order";
  if (hasAny(task, BUILD_KEYS)) return "build";
  if (CHOICE_KEYS.some((key) => nonEmptyList(task[key])) || hasAny(task, ["correctOptionId", "correctOptionIds", "correctIndex", "correctOption", "correctCategoryId", "correctRowId", "correctLandmarkId", "correctObjectId", "correctId"])) return "choice";
  if (hasAny(task, ["answer", "correctValue", "correctAnswer", "expected", "expectedValue", "answerCount"])) return "typed";
  return "build";
}

// ---------- Realm adapters ----------
type Adapter = (task: Item, draw: Draw) => Features;

const modeOf = (task: Item) => text(task.mode) || text(task.scene) || text(task.variant);

/** Realms whose lessons and quizzes use the same task kinds (kind + mode). */
const sharedKinds: Adapter = (task) => {
  const kind = text(task.kind);
  const mode = modeOf(task);
  const extras = [text(task.display), text(task.render)].filter(Boolean);
  const visuals = visualsOf(task);
  return {
    kind: mode ? `${kind}:${mode}` : kind,
    rep: [kind, ...extras, ...visuals].join(" · "),
    form: answerFormOf(task),
  };
};

/**
 * Pattern Peaks: the card type is the template; its layout is the representation. A fact-family card
 * that shows the known fact beside the one to complete is not the same card as the bare unknown.
 */
const pattern: Adapter = (task) => {
  const visual = isItem(task.visual) ? task.visual : null;
  const type = visual ? visualName(visual) : "text";
  return { kind: type, rep: visual ? `${type} · ${cardLayout(visual)}` : type, form: answerFormOf(task) };
};

const UNKNOWN = /\?|□|_{2,}/;
function cardLayout(visual: Item) {
  if (!Array.isArray(visual.cards)) return "single card";
  const kinds = new Set<string>(visual.cards.filter(isItem).map((card) => {
    const shown = [...(Array.isArray(card.tokens) ? card.tokens : []), card.result ?? ""].map(String).join(" ");
    return UNKNOWN.test(shown) ? "unknown" : "known fact";
  }));
  return ["known fact", "unknown"].filter((kind) => kinds.has(kind)).join(" + ") || "empty";
}

/**
 * Chance Hollow Levels 3–6: the weekly quiz asks every question as a choice in its own wrapper, so its
 * task kind cannot be compared; the apparatus (coin, die, spinner, bag, results table) can.
 */
const chance: Adapter = (task) => ({ kind: UNCOMPARED, rep: apparatusOf(task), form: answerFormOf(task) });

function apparatusOf(task: Item): string {
  if (isItem(task.visual)) return visualName(task.visual);
  if (typeof task.tool === "string") return task.tool;
  if (Array.isArray(task.tools)) {
    return [...new Set(task.tools.filter(isItem).map((tool) => (isItem(tool.visual) ? visualName(tool.visual) : "text")))].sort().join(" + ");
  }
  if (Array.isArray(task.bag)) return "bag";
  if (Array.isArray(task.wedges) || Array.isArray(task.colours) || typeof task.targetWinning === "number") return "spinner";
  return "text";
}

/** Levels 7 and 8: authored items; the answer spec says what is asked for, the visual how it is shown. */
const authored: Adapter = (task) => {
  const spec = isItem(task.answerSpec) ? text(task.answerSpec.kind) : "";
  const visuals = visualsOf(task);
  return { kind: spec || text(task.kind), rep: visuals.length ? visuals.join(" + ") : "text", form: answerFormOf(task) };
};

/**
 * Number Nexus, Ground to Level 6. Weekly quizzes are written in their own vocabulary (mcq / typed
 * plus a quiz picture), so the task kind cannot be compared directly. The kind axis is the word
 * problem's structure instead (join, take away, compare, share...), read the same way from both.
 * Pictures are compared by family and answers by the steps the app marks (number-nexus.ts).
 */
const number: Adapter = (task, draw) => {
  const problem = problemTypes(task);
  const kind = problem.length ? problem.join("+") : UNCOMPARED;
  if (draw.src === "quiz") return { kind, ...numberQuizQuestion(draw.item, task, draw.level, answerFormOf(task)) };
  if (draw.level <= 1) return { kind, ...legacyNumberTask(task) };
  const visuals = visualsOf(task).filter((visual) => visual !== "numeric_input_only").map(pictureFamily);
  const plainKind = /^(typed_response|multiple_choice)$/.test(text(task.kind));
  return {
    kind,
    rep: visuals.length ? visuals.join(" + ") : plainKind ? "numerals and words" : pictureFamily(text(task.kind)),
    form: handsOnLessonSteps(task, draw.level, draw.lessonId) ?? answerFormOf(task),
  };
};

const ADAPTERS: Record<Realm, Adapter> = {
  number,
  measurement: sharedKinds,
  space: sharedKinds,
  statistics: sharedKinds,
  pattern,
  chance,
};

export function featuresOf(draw: Draw): Features {
  const task = unwrap(draw.item);
  // Level 7 Number and Measurelands quizzes and every Level 8 item reuse the lesson generators.
  const features = draw.level >= 7 ? authored(task, draw) : ADAPTERS[draw.realm](task, draw);
  if (draw.src === "quiz" && features.form.split("+").includes("choice") && interpretationChoice(task)) {
    features.form = features.form.split("+").map((step) => (step === "choice" ? INTERPRETATION_CHOICE : step)).join("+");
  }
  return features;
}

// ---------- Interpretation and method choices ----------
/**
 * A quiz choice whose options are all words (a judgement, a statement, a method, a word like
 * "Unlikely") is an interpretation or method question, where choosing is the skill. A choice between
 * values (numbers, measures, fractions, times, lists of numbers, place-value parts, number words) is a
 * computed answer offered as options, which makes the quiz easier than typing it.
 */
export const INTERPRETATION_CHOICE = "choice (interpretation)";
const VALUE_OPTION = /^[\s$€£−+\-]*\d[\d\s.,:/×÷+−\-]*(\s*(%|°[CF]?|[a-zA-Zµ]{1,3}[²³]?|o'clock|hours?|minutes?|days?|weeks?|cubes?|cups?|blocks?|counters?|outcomes?|units?|squares?))?\s*$/;
// Values written with words: "3 tens and 4 ones", "4 and 6", "twenty-two thousand three hundred and five".
const PLACE_VALUE_OPTION = /^(\s*(\d[\d,.]*|hundreds?|tens?|ones?|thousands?|tenths?|hundredths?|thousandths?|and|,|\+))+\s*$/i;
const NUMBER_WORD_OPTION = /^(\s*(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|and|-))+\s*$/i;
// A number with a short unit: "4 sides", "3 non-winning outcomes".
const COUNTED_OPTION = /^[−-]?\d[\d,.]*\s+[a-z-]+(\s+[a-z-]+){0,2}\.?$/i;
const isValueOption = (value: string) => [VALUE_OPTION, PLACE_VALUE_OPTION, NUMBER_WORD_OPTION, COUNTED_OPTION].some((pattern) => pattern.test(value));
const OPTION_LISTS = ["options", "textOptions", "choices", "displayOptions", "unitOptions", "numberOptions", "tickOptions", "differenceOptions", "problemOptions", "reasonOptions", "detectiveOptions", "diagnoseOptions"];

export function optionText(option: unknown): string | null {
  if (typeof option === "string" || typeof option === "number") return String(option);
  if (!isItem(option)) return null;
  for (const key of ["label", "text", "value", "display"]) if (typeof option[key] === "string" || typeof option[key] === "number") return String(option[key]);
  return null;
}

export function interpretationChoice(task: Item): boolean {
  const options = OPTION_LISTS.flatMap((key) => (Array.isArray(task[key]) ? (task[key] as unknown[]) : []));
  if (!options.length) return false;
  const texts = options.map(optionText);
  // Pictures with no words (figures, nets, scales) are not judged: they stay ordinary choices.
  if (texts.some((value) => value === null || !value.trim())) return false;
  return texts.every((value) => !isValueOption(value!.trim()) && /[a-z]{2,}/i.test(value!));
}

// ---------- Word-problem structure (Number Nexus) ----------
// Read from the story text, the same way for lessons and quizzes. A tag is only claimed on a clear cue.
const PROBLEM_CUES: Array<[string, RegExp]> = [
  ["compare", /\b(more|fewer|less) than\b|\bhow many (more|fewer|less)\b(?! (arrive|arrived|join|joined|came|come|are needed|is needed|to make|do you need|does .* need))|\bdifference between\b/i],
  ["share", /\bshar(e|es|ed|ing)\b|\bequal(ly)? (shar|split)|\bhow many (does )?each (friend|child|person|team|group|kid)\b/i],
  ["groups", /\b(groups|rows|bags|boxes|packs|teams) of \d+\b|\b\d+ (groups|rows|bags|boxes|packs)\b|\b\d+ in each\b|\bequal groups\b|\bhow many (groups|boxes|bags|packs|rows)\b/i],
  ["take-away", /\b(left|remain|remains|ate|gave away|flew away|fly away|flies away|taken|take away|took|roll away|rolled away|used|spent|spend|lost|popped|went home|leave|leaves|removed|crossed)\b/i],
  ["join", /\b(more (arrive|arrived|join|joined|came|come)|arrive|arrives|joined?|joins|altogether|in all|wins? \d+ more|gets? \d+ more|got \d+ more|found \d+ more|bought \d+ more|buys? \d+ more|now has)\b/i],
];
const STORY_KEYS = ["story", "prompt", "question", "storyText"];

/** The word-problem structures a story uses (empty when the task is not a word problem). */
export function problemTypes(task: Item): string[] {
  const story = STORY_KEYS.map((key) => text(task[key])).join(" ");
  const fixed = legacyProblem(task);
  if ((story.match(/\d+/g) ?? []).length < 2 && !fixed) return [];
  const tags = new Set<string>(fixed ?? []);
  if (tags.size === 0) for (const [tag, cue] of PROBLEM_CUES) if (cue.test(story)) tags.add(tag);
  // "How many more Mia has" is a comparison, and "3 groups of 2 altogether" is grouping, not a join.
  if (tags.has("compare") || tags.has("groups") || tags.has("share")) tags.delete("join");
  // Sharing into equal groups is sharing.
  if (tags.has("share")) tags.delete("groups");
  return [...tags].sort();
}

// Legacy Ground and Level 1 lesson kinds whose problem structure is in their fields, not their text.
const FOUNDATION_PROBLEM: Record<string, string[]> = { add_to: ["join"], take_away: ["take-away"], equal_share: ["share"], equal_group: ["groups"] };
const legacyProblem = (task: Item) => (task.kind === "groundFoundation" ? FOUNDATION_PROBLEM[text(task.mode)] : LEGACY_PROBLEM[text(task.kind)]);
const SHARE = ["share"];
const GROUPS = ["groups"];
const LEGACY_PROBLEM: Record<string, string[]> = {
  shareDeal: SHARE, shareDrag: SHARE, shareFair: SHARE, groupBoxesInput: SHARE, groupBoxesTap: SHARE, missingGroupSize: SHARE,
  equalGroups: GROUPS, equalGroupsMcq: GROUPS, groupBoxes: GROUPS, howManyGroups: GROUPS, packBoxes: GROUPS, groupGrabBags: GROUPS,
  tapGroupsSkipCount: GROUPS, buildGroupsSkipCount: GROUPS, chooseSkipCount: GROUPS, arrayBuilder: GROUPS, barGroupModel: GROUPS,
  missingGroupCount: GROUPS, groupCountVisual: GROUPS, groupStory: GROUPS, howManyGroupsStory: GROUPS, twoStepGrouping: GROUPS,
  compareBars: ["compare"],
  subtractTakeAway: ["take-away"], subtractMoveToTaken: ["take-away"], subtractBar: ["take-away"],
  addDots: ["join"], moneyAddPrices: ["join"], moneyChangeUp: ["take-away"], moneyHowMuchMore: ["take-away"],
};

