// Help in weekly quizzes (part of CHECK 1, qa:quiz-lesson-alignment). Lessons teach with explicit
// instructions and visuals; weekly quizzes give NO help before the child answers (Sean, 29 Dec 2026).
// A quiz question is flagged when, before it is answered, it shows or speaks a hint, a helper line, a
// strategy note, a worked example, a running count, a label that gives the answer, or a scene that
// walks the child to the answer.
//
// Two sources, both read from the generated question:
//   - data: fields the question carries (hint, helper, notes, labels, placeholders, the prompt itself);
//   - components: help a component draws by itself for a task kind and scene. Number Nexus and
//     Measurelands weekly quizzes (Ground to Level 7) are drawn by app/session/page.tsx with
//     TaskRenderer and NO assessmentMode, so the lesson-mode help of each card is on. The other realms'
//     quizzes (StarpathVoyageQuiz) pass assessmentMode, so their gated help is off.
// The component table was checked against components/ on 29 Dec 2026; each entry names its file.
//
// Never flagged: feedback and explanations shown after answering (feedback*, explanation, steps,
// "Show me why" in the review), read-aloud of the question itself, and the known-fact card of a
// "Use the known fact…" question, where the card is the question.
import { usesDaysTrain, usesMeasureStage } from "@/lib/measurelands-ground-scenes";
import { addUnitsKind } from "@/lib/measurelands-level1-hands-on";
import { rulerLineUpTask } from "@/lib/measurelands-level3-hands-on";
import { clockElapsedTask, rectangleArea, rulerTypedTask, turnRayTask } from "@/lib/measurelands-level4-6-hands-on";
import { groundQuizHandsOn } from "@/lib/ground-hands-on";
import { level1QuizHandsOn } from "@/lib/level1-hands-on";
import { quizMoneyValues } from "@/lib/level2-hands-on";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import type { Draw, Item } from "@/scripts/content-guards/types";

/** What kind of help it is. */
export type HelpTag =
  | "hint" // a hint line or "Show a hint" button
  | "helper line" // the activity's helper text, shown under the prompt
  | "strategy note" // how to work it out ("Multiply length by width", "Double the threes fact")
  | "worked example" // a solved example or worked pair beside the question
  | "running count" // a count, total or reading that updates as the child works and ends on the answer
  | "answer shown" // a label, caption, readout or highlight that already states the answer
  | "walked to the answer"; // the scene acts the answer out, stops on it, or cannot be answered wrongly

/** One piece of help: `value` is stable (the baseline key), `text` is what the child sees. */
export type QuizHelp = { value: string; text: string };

const isItem = (value: unknown): value is Item => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const help = (tag: HelpTag, where: string, shown: string): QuizHelp => ({ value: `${tag} · ${where}`, text: shown.replace(/\s+/g, " ").slice(0, 140) });

// ---------- Data: fields that are help wherever they appear ----------
const HINT_KEYS = ["hint", "hintText", "tip", "tips", "supportText", "coaching", "coachText", "coachLine", "strategyClue", "strategyHint", "workedExample"];
const HELP_FLAGS = ["showWorkedExample", "showStrategyClue", "showSupportModel", "supportVisual", "showHint", "showMeWhy", "showRunningCount", "showRunningTotal", "arrayReveal"];
/** Question kinds whose component hides `helper` in a quiz (renderMode === "lesson" only). */
const HELPER_HIDDEN_IN_QUIZ = new Set(["multiple_choice", "typed_response", "number_order"]);
/** Prompt or read-aloud wording that coaches the method rather than asking the question. */
const COACHING = /\b(remember|hint|tip)\b\s*[:—-]|\bskill guide\b|\bif you need help\b|\bfirst (calculate|work out|find|count)\b|\bcount the symbols\b.*\bthen multiply\b|\bmultiply length by width\b|\buse rows times columns\b|\bwork out \d+ times \d+\b|\bwork out each total using the key\b/i;

function dataHelp(item: Item, task: Item): QuizHelp[] {
  const found: QuizHelp[] = [];
  for (const source of new Set([item, task])) {
    for (const key of HINT_KEYS) if (text(source[key])) found.push(help("hint", key, text(source[key])));
    for (const key of HELP_FLAGS) if (source[key] === true || isItem(source[key])) found.push(help("worked example", key, key));
    const visual = isItem(source.visual) ? source.visual : null;
    if (visual) {
      for (const key of HINT_KEYS) if (text(visual[key])) found.push(help("hint", `visual.${key}`, text(visual[key])));
      if (visual.showWorkedExample === true) found.push(help("worked example", "visual.showWorkedExample", text(visual.type)));
    }
  }
  const helper = text(task.helper);
  if (helper && !HELPER_HIDDEN_IN_QUIZ.has(text(task.kind))) found.push(help("helper line", "helper", helper));

  // IntegerContextVisual always prints its note, or a default one ("Use the context card, then track…").
  const visual = isItem(task.visual) ? task.visual : null;
  if (visual?.type === "integer_context") found.push(help("strategy note", "integer context note", text(visual.noteText) || "Use the context card, then track the movement on the number line."));
  // ExpressionFlowVisual prints each card's note ("Double the threes fact").
  if (visual && Array.isArray(visual.cards)) {
    for (const card of visual.cards.filter(isItem)) if (text(card.note)) found.push(help("strategy note", "card note", text(card.note)));
  }
  // StatisticaMediaAnalysisCard prints the evidence note ("First calculate the total…").
  if (text(task.evidenceNote)) found.push(help("strategy note", "evidence note", text(task.evidenceNote)));

  const answer = answerOf(task) ?? answerOf(item);
  const placeholder = text(task.placeholder) || text(item.placeholder);
  if (answer && placeholder && containsAnswer(placeholder, answer)) found.push(help("answer shown", "placeholder", placeholder));
  if (answer && !knownFactQuestion(task)) {
    for (const label of visualLabels(task)) if (containsAnswer(label, answer) && !mentions(promptOf(task, item), answer)) found.push(help("answer shown", "picture label", label));
  }

  const prompt = promptOf(task, item);
  const coached = COACHING.exec(prompt);
  if (coached) found.push(help("strategy note", "prompt", prompt));
  return found;
}

const promptOf = (task: Item, item: Item) => [task.prompt, task.speakText, task.question, item.prompt].map(text).filter(Boolean).join(" ");

/** "Use the known fact…": the known-fact card is the question (Level 5 Pattern Peaks Week 1). */
const knownFactQuestion = (task: Item) => /^use the known fact/i.test(text(task.prompt));

const ANSWER_KEYS = ["answer", "correctAnswer", "correctValue", "answerValue", "correctNumber", "expected", "expectedValue"];
function answerOf(task: Item): string | null {
  for (const key of ANSWER_KEYS) {
    const value = task[key];
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

// Picture labels and captions (not card tokens, not the data a graph or table shows).
const LABEL_KEYS = new Set(["label", "caption", "title", "visualLabel", "totalLabel", "description"]);
function visualLabels(task: Item): string[] {
  const labels: string[] = [];
  for (const [key, value] of Object.entries(task)) {
    if (!/^(visual|[a-z0-9]+Visual)$/.test(key) || !isItem(value)) continue;
    for (const [field, shown] of Object.entries(value)) if (LABEL_KEYS.has(field) && text(shown)) labels.push(text(shown));
  }
  if (text(task.visualLabel)) labels.push(text(task.visualLabel));
  return labels;
}

/**
 * The answer appears in the text as a whole value ("1/2" also as "1 of 2"). Only numeric answers of two
 * or more characters are judged (a single digit, a letter or a word is too common), and only in short
 * labels: a caption listing the data (three or more numbers) is the question's own data.
 */
const NUMERIC_ANSWER = /^[−-]?(\d[\d,]*(\.\d+)?|\d+\s*\/\s*\d+)$/;
function containsAnswer(shown: string, answer: string): boolean {
  if (!NUMERIC_ANSWER.test(answer) || answer.length < 2) return false;
  if ((shown.match(/\d+(\.\d+)?/g) ?? []).length > 2) return false;
  return mentions(shown, answer);
}

/** A value the prompt already gives is not given away by a label that repeats it. */
function mentions(shown: string, answer: string): boolean {
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const forms = [answer];
  const fraction = /^(\d+)\s*\/\s*(\d+)$/.exec(answer);
  if (fraction) forms.push(`${fraction[1]} of ${fraction[2]}`);
  return forms.some((form) => new RegExp(`(^|[^\\w.])${escape(form)}($|[^\\w.])`, "i").test(shown));
}

// ---------- Components: help a card draws for its kind and scene ----------
type Rule = { realm: "number" | "measurement"; levels: number[]; kind: string; scenes?: string[]; tag: HelpTag; where: string; text: string; when?: (task: Item, draw: Draw) => boolean };
const ALL = [0, 1, 2, 3, 4, 5, 6, 7];
const asTask = (task: Item) => task as unknown as PracticeTask;
const compareTask = (task: Item) => task as unknown as Parameters<typeof usesMeasureStage>[0];

const MEASURELANDS: Rule[] = [
  { realm: "measurement", levels: [0], kind: "measurementCompare", tag: "walked to the answer", where: "MeasurelandsMeasureStage", text: "the scene tips, grows or fills to show the answer before the answer buttons wake", when: (t) => usesMeasureStage(compareTask(t)) },
  { realm: "measurement", levels: [0], kind: "measurementCompare", tag: "strategy note", where: "MeasurelandsDaysTrain", text: "the days train has an empty carriage where the answer goes", when: (t) => usesDaysTrain(compareTask(t)) },
  { realm: "measurement", levels: [0], kind: "measurementCompare", scenes: ["sequence"], tag: "strategy note", where: "sequence read-aloud", text: "\"Look at the pattern. They are getting …\"", when: (t) => /getting/i.test(text(t.speakText)) || !text(t.speakText) },
  { realm: "measurement", levels: [0], kind: "measurePath", scenes: ["build"], tag: "running count", where: "MeasurelandsPathTaskCard build", text: "\"{count} / {target}\" readout; succeeds by itself at the target" },
  { realm: "measurement", levels: [1, 2], kind: "measurePath", scenes: ["build", "count"], tag: "walked to the answer", where: "MeasurelandsMeasureStage add units", text: "blocks stop at the exact length (dashed outline at the target)", when: (t, d) => addUnitsKind(asTask(t), d.level) === "block" },
  { realm: "measurement", levels: [0, 1, 2], kind: "measurePath", scenes: ["compare", "order", "same"], tag: "answer shown", where: "MeasurelandsPathTaskCard counts", text: "\"{n} blocks\" printed and read under every path" },
  { realm: "measurement", levels: [2], kind: "measurePath", scenes: ["reMeasure"], tag: "walked to the answer", where: "MeasurelandsPathTaskCard reMeasure", text: "guided steps: \"Try smaller blocks →\", then the blocks are laid for the child" },
  { realm: "measurement", levels: [2], kind: "measurePath", scenes: ["measureYourWay"], tag: "walked to the answer", where: "MeasurelandsPathTaskCard measureYourWay", text: "dashed cells show the gap; \"{n} more to fill\"; succeeds by itself" },
  { realm: "measurement", levels: [2], kind: "measurePath", scenes: ["estimateSlider"], tag: "walked to the answer", where: "MeasurelandsPathTaskCard estimateSlider", text: "the slider starts within the marking tolerance of the answer" },
  { realm: "measurement", levels: ALL, kind: "massMeasure", scenes: ["compare", "equal", "order"], tag: "answer shown", where: "MeasurelandsMassMeasureCard counts", text: "\"· N cubes\" on each scale (read aloud even when hidden)" },
  { realm: "measurement", levels: ALL, kind: "capacityMeasure", scenes: ["compare", "equal", "order"], tag: "answer shown", where: "MeasurelandsCapacityMeasureCard counts", text: "\"· N cups\" on each container (read aloud even when hidden)" },
  { realm: "measurement", levels: [1, 2], kind: "massMeasure", scenes: ["count"], tag: "walked to the answer", where: "MeasurelandsMeasureStage add cubes", text: "the beam levels at the exact count: \"Level! Count the cubes\"", when: (t, d) => addUnitsKind(asTask(t), d.level) !== null },
  { realm: "measurement", levels: [1, 2], kind: "capacityMeasure", scenes: ["count"], tag: "walked to the answer", where: "MeasurelandsMeasureStage add cups", text: "the container stops at the exact count: \"Full! Count the cups\"", when: (t, d) => addUnitsKind(asTask(t), d.level) !== null },
  { realm: "measurement", levels: [1], kind: "calendarNavigate", scenes: ["explore"], tag: "strategy note", where: "MeasurelandsCalendarNavigateCard explore", text: "\"One week later is one row down.\"" },
  { realm: "measurement", levels: [2], kind: "calendarNavigate", scenes: ["between", "until"], tag: "running count", where: "MeasurelandsCalendarNavigateCard", text: "\"Days counted: N\" with the path highlighted" },
  { realm: "measurement", levels: [2], kind: "calendarNavigate", scenes: ["whichCount"], tag: "answer shown", where: "MeasurelandsCalendarNavigateCard whichCount", text: "exactly the counted days are drawn dashed" },
  { realm: "measurement", levels: [1], kind: "timeSequence", scenes: ["which", "before"], tag: "answer shown", where: "MeasurelandsTimeSequenceCard train", text: "carriages labelled Yesterday / Today / Tomorrow under each event" },
  { realm: "measurement", levels: [1], kind: "timeSequence", scenes: ["build"], tag: "strategy note", where: "MeasurelandsTimeSequenceCard build", text: "labelled carriages; the gap shows which slot is next" },
  { realm: "measurement", levels: [1], kind: "weekCycle", scenes: ["count"], tag: "answer shown", where: "MeasurelandsWeekCycleCard count", text: "a strip of exactly 7 day cards under a \"1 WEEK\" brace" },
  { realm: "measurement", levels: [1], kind: "weekCycle", scenes: ["findWeeks"], tag: "answer shown", where: "MeasurelandsWeekCycleCard findWeeks", text: "rows labelled \"Week 1…Week N\"" },
  { realm: "measurement", levels: [1], kind: "weekCycle", scenes: ["buildMonth"], tag: "answer shown", where: "MeasurelandsWeekCycleCard buildMonth", text: "\"1 Month = 4 weeks\" with slots Week 1–4" },
  { realm: "measurement", levels: [1], kind: "weekCycle", scenes: ["whichBigger"], tag: "strategy note", where: "MeasurelandsWeekCycleCard whichBigger", text: "\"1 Week\" and \"1 Month\" pages drawn to size" },
  { realm: "measurement", levels: [0], kind: "balanceScale", tag: "walked to the answer", where: "MeasurelandsBalanceScaleCard pile", text: "live \"Balanced!\" verdict; succeeds by itself once balanced", when: (t) => t.scales == null && t.judge == null && t.fixActions == null },
  { realm: "measurement", levels: [2], kind: "toolChoice", scenes: ["measureIt"], tag: "running count", where: "MeasurelandsToolChoiceCard measureIt", text: "exactly `target` dashed slots and \"0 / {target}\"; succeeds by itself" },
  { realm: "measurement", levels: [2], kind: "toolChoice", scenes: ["estimateReveal"], tag: "walked to the answer", where: "MeasurelandsToolChoiceCard estimateReveal", text: "Reveal shows the counts and Continue always marks it correct" },
  { realm: "measurement", levels: ALL, kind: "toolChoice", scenes: ["best"], tag: "strategy note", where: "tool focus caption", text: "each tool is captioned with what it measures", when: (t) => Array.isArray(t.tools) && t.tools.some((tool) => isItem(tool) && text(tool.focus)) },
  { realm: "measurement", levels: [2], kind: "analogClock", scenes: ["build"], tag: "running count", where: "MeasurelandsAnalogClockCard build", text: "a live reading (\"Quarter past 5\") as the hands move" },
  { realm: "measurement", levels: ALL, kind: "analogClock", scenes: ["read"], tag: "answer shown", where: "digital time under the clock", text: "showDigital", when: (t) => t.showDigital === true },
  { realm: "measurement", levels: [2], kind: "fractionTurn", tag: "running count", where: "MeasurelandsFractionTurnCard dial", text: "parts light up as the hand sweeps past them" },
  { realm: "measurement", levels: [3, 4], kind: "rulerMeasure", scenes: ["startZero"], tag: "answer shown", where: "MeasurelandsRulerCard zero mark", text: "every ruler marks its 0 in red" },
  { realm: "measurement", levels: [3], kind: "rulerMeasure", scenes: ["measure"], tag: "walked to the answer", where: "MeasurelandsRulerCard line up", text: "\"Lined up! … Read the number at the other end.\"", when: (t) => rulerLineUpTask(asTask(t)) },
  { realm: "measurement", levels: [4], kind: "rulerMeasure", scenes: ["measure"], tag: "strategy note", where: "MeasurelandsRulerCard mm", text: "\"Then count the small mm marks past the last centimetre.\"", when: (t) => rulerTypedTask(asTask(t)) },
  { realm: "measurement", levels: [3], kind: "unitChoice", scenes: ["aboutMetre", "compareMetre"], tag: "worked example", where: "MeasurelandsRulerCard metre stick", text: "\"One metre to compare against\" reference" },
  { realm: "measurement", levels: [3], kind: "massScale", scenes: ["read", "match"], tag: "answer shown", where: "MeasurelandsScale digital", text: "a kg scale with no dial prints its reading", when: (t) => isDigitalKg(t) },
  { realm: "measurement", levels: [3, 4], kind: "angleQuest", scenes: ["compareRight"], tag: "answer shown", where: "MeasurelandsAngleCard corner tester", text: "\"The green arm sits inside / on the edge of / outside the corner.\"" },
  { realm: "measurement", levels: [4], kind: "angleQuest", scenes: ["classify"], tag: "hint", where: "MeasurelandsAngleCard hint", text: "\"💡 Show a hint\" gallery of named angle types and a right-angle marker" },
  { realm: "measurement", levels: [4], kind: "angleQuest", scenes: ["pickAngle"], tag: "answer shown", where: "angle figure emoji", text: "only the correct figure carries the prompt object's emoji", when: (t) => Array.isArray(t.figures) && t.figures.some((f) => isItem(f) && f.emoji === "📏") },
  { realm: "measurement", levels: [5, 6], kind: "area", scenes: ["arrayArea"], tag: "running count", where: "MeasurelandsAreaCard drag rectangle", text: "live \"N rows × M columns\" over a dashed target", when: (t) => rectangleArea(asTask(t)) },
  { realm: "measurement", levels: [5], kind: "area", scenes: ["spotMistake"], tag: "strategy note", where: "MeasurelandsAreaCard array readout", text: "\"N rows × M columns\"" },
  { realm: "measurement", levels: [6], kind: "area", scenes: ["calcDims"], tag: "hint", where: "MeasurelandsAreaCard keypad", text: "\"Rows × columns = area.\"" },
  { realm: "measurement", levels: [6], kind: "area", scenes: ["compositeTotal", "compositeMistake"], tag: "walked to the answer", where: "MeasurelandsAreaCard composite", text: "the shape is already split into labelled rectangles" },
  { realm: "measurement", levels: [6], kind: "area", scenes: ["splitWorks"], tag: "strategy note", where: "MeasurelandsAreaCard split", text: "\"Pick the split where BOTH parts are rectangles.\"" },
  { realm: "measurement", levels: [4], kind: "temperature", scenes: ["compare", "order"], tag: "answer shown", where: "MeasurelandsTemperatureCard values", text: "\"{value}°C\" printed under each thermometer" },
  { realm: "measurement", levels: [4], kind: "timeQuest", scenes: ["finishTime"], tag: "running count", where: "MeasurelandsTimeQuestCard elapsed", text: "live \"Time passed\"; the box opens only at the finish", when: (t) => clockElapsedTask(asTask(t)) },
  { realm: "measurement", levels: [4], kind: "timeQuest", scenes: ["howLong"], tag: "walked to the answer", where: "MeasurelandsTimeQuestCard elapsed", text: "the answer box opens exactly when the hands reach the finish", when: (t) => clockElapsedTask(asTask(t)) },
  { realm: "measurement", levels: [4], kind: "timeQuest", scenes: ["timeline"], tag: "running count", where: "MeasurelandsTimeline", text: "the duration bracket updates as the child taps" },
  { realm: "measurement", levels: ALL, kind: "metricUnit", scenes: ["accuracyPick"], tag: "strategy note", where: "task note", text: "note", when: (t) => Boolean(text(t.note)) },
  { realm: "measurement", levels: ALL, kind: "precisionMeasure", scenes: ["whichAccurate"], tag: "strategy note", where: "task note", text: "note", when: (t) => Boolean(text(t.note)) },
  { realm: "measurement", levels: [5], kind: "protractor", scenes: ["construct"], tag: "walked to the answer", where: "MeasurelandsProtractorCard construct", text: "target ghost, live degrees, snap; Build opens only at the target" },
  { realm: "measurement", levels: [5], kind: "protractor", scenes: ["read"], tag: "answer shown", where: "MeasurelandsProtractorCard guidance", text: "the correct scale glows: \"Read from the 0° on your baseline arm.\"", when: (t) => (t.guidance ?? "full") === "full" },
  { realm: "measurement", levels: [5], kind: "protractor", scenes: ["read", "whichScale", "mistake"], tag: "strategy note", where: "MeasurelandsProtractorCard baseline", text: "baseline arm glows: \"Read from the 0° on your baseline arm.\"", when: (t) => t.scene !== "read" || t.guidance === "baseline" },
  { realm: "measurement", levels: [5, 6], kind: "time24", scenes: ["convert"], tag: "answer shown", where: "MeasurelandsTime24Card placeholder", text: "the box says \"e.g. 19:45\"", when: (t) => answerOf(t) === "19:45" || t.correctDisplay === "19:45" },
  { realm: "measurement", levels: [5], kind: "time24", scenes: ["departure"], tag: "answer shown", where: "MeasurelandsTime24Card timetable", text: "the asked destination's row is highlighted" },
  { realm: "measurement", levels: [5], kind: "time24", scenes: ["midnight"], tag: "worked example", where: "MeasurelandsTime24Card midnight", text: "the other card shows its 24-hour value" },
  { realm: "measurement", levels: [6], kind: "angleReason", scenes: ["find", "which"], tag: "strategy note", where: "MeasurelandsAngleReasonCard turn ray", text: "\"Angles on a straight line add to 180°\"; \"Known angles: a + b\"", when: (t, d) => turnRayTask(d.level, asTask(t)) },
  { realm: "measurement", levels: [6], kind: "metricConvert", scenes: ["compare"], tag: "strategy note", where: "MeasurelandsMetricConvertCard", text: "\"Convert to the same unit, then compare.\"" },
  { realm: "measurement", levels: [6], kind: "investigation", tag: "strategy note", where: "MeasurelandsInvestigationCard", text: "a strategy chip per part (Area, Perimeter…) and part notes" },
];

function isDigitalKg(task: Item): boolean {
  const scales = [task, ...(Array.isArray(task.options) ? task.options.filter(isItem) : [])];
  return scales.some((scale) => /^kg$/i.test(text(scale.unit) || text(task.unit)) && scale.scaleType == null && scale.precision == null);
}

// Number Nexus quiz screen (app/session/page.tsx and components/quiz/*), Ground to Level 2.
function numberScreenHelp(item: Item, draw: Draw): QuizHelp[] {
  const found: QuizHelp[] = [];
  const visual = isItem(item.visual) ? item.visual : null;
  const prompt = text(item.prompt).toLowerCase();
  const level1Board = draw.level === 1 ? level1QuizHandsOn(item as Parameters<typeof level1QuizHandsOn>[0]) : null;
  if (visual?.type === "rows" && !level1Board) {
    if (prompt.startsWith("tap the groups")) found.push(help("running count", "skip-count readout", "\"Skip count: 5 → 10 → 15\" grows as groups are tapped"));
    else found.push(help("strategy note", "rows caption", "\"Each row is one group.\""));
    if (draw.week === 9) found.push(help("strategy note", "week 9 rows outlined", "every group is outlined in amber"));
  }
  if (draw.level === 0) {
    const board = groundQuizHandsOn(item as Parameters<typeof groundQuizHandsOn>[0]);
    if (board === "touch") found.push(help("running count", "Ground touch count", "a count chip goes up with each touch"));
    if (board === "pair" || board === "act" || board === "hop") found.push(help("walked to the answer", `Ground ${board} board`, board === "pair" ? "leftovers glow after pairing" : board === "act" ? "\"Now count them all\"; trays fill" : "Numbot hops along the stones"));
    if (visual?.type === "ground_quiz_part_whole" && typeof visual.whole === "number" && visual.whole <= 10) found.push(help("answer shown", "Ground part-whole ten frame", "the empty ten-frame cells are the missing part"));
  }
  if (level1Board === "array") found.push(help("running count", "Level 1 array pile", "\"{total} left in the pile\" and running row totals"));
  if (level1Board === "share" || level1Board === "group" || level1Board === "split") found.push(help("running count", `Level 1 ${level1Board} board`, "a live total per group or \"a + b so far\""));
  if (level1Board === "jump") found.push(help("strategy note", "Level 1 jump board", "\"Drag Numbot one jump of {step}\""));
  if (level1Board === "join" || level1Board === "takeAway") found.push(help("strategy note", "Level 1 act-out mats", "\"started with N\", \"Now count…\""));
  if (draw.level === 2 && quizMoneyValues(item as Parameters<typeof quizMoneyValues>[0])) found.push(help("running count", "Level 2 money board", "running-total badges as each note and coin is touched"));
  return found;
}

/** Every piece of help a weekly quiz question gives before it is answered. */
export function quizHelpOf(draw: Draw, task: Item): QuizHelp[] {
  const found = dataHelp(draw.item, task);
  const sessionQuiz = draw.level <= 7 && (draw.realm === "number" || draw.realm === "measurement");
  if (sessionQuiz && draw.realm === "measurement") {
    const scene = text(task.scene) || text(task.mode);
    for (const rule of MEASURELANDS) {
      if (rule.kind !== task.kind || !rule.levels.includes(draw.level) || (rule.scenes && !rule.scenes.includes(scene))) continue;
      if (rule.when && !rule.when(task, draw)) continue;
      found.push(help(rule.tag, rule.where, rule.text === "note" ? text(task.note) : rule.text));
    }
  }
  if (sessionQuiz && draw.realm === "number" && draw.level <= 2) found.push(...numberScreenHelp(draw.item, draw));
  const seen = new Set<string>();
  return found.filter((entry) => !seen.has(entry.value) && seen.add(entry.value));
}
