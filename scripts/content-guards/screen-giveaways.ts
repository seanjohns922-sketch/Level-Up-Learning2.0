// CHECK 3 — qa:screen-giveaways: what the screen DRAWS gives the answer away (Sean, 30 Dec 2026).
// The other checks read task data; this one works out what each component prints, from the display
// logic the components themselves use (lib/number-line-scale.ts, lib/measuring-scales.ts), and fails
// when the picture does the child's work:
//   scale    — a number line, scale or axis with more than 20 numbered gaps; a placement or reading
//              answer that is a printed number; a target on the line's end; a flag, pointer or needle
//              that starts on the answer;
//   printed  — the answer printed in the helper, a hint, a picture label, a readout or a chip, where
//              reading it is not the skill (the number being placed, a known fact used to derive
//              another, and data being compared are never giveaways);
//   distinct — the correct choice is the only one of its kind (the only one with a unit, the only
//              fraction among whole numbers, the only long one);
//   repeat   — the same question twice in one weekly quiz (collect-level.ts, with quizQuestionKey).
// "certain" findings are clearly wrong and fail the build when new; "check" findings need teaching
// judgement (the week topic, lesson focus and curriculum code are read) and are only reported.
import { estimateSlider, dialLabels, jugMarks, jugMinorStep, labScale, massScaleConfig, massScaleDisplay, thermometerLabels } from "@/lib/measuring-scales";
import {
  MAX_NUMBER_LINE_LABEL_GAPS, fractionLineRange, fractionPlaceLine, graphAxisTicks, inequalityLineTicks, integerLineLayout, integerTicks,
  level8LineTicks, numberLineDisplay, quizLineLabelled, tapLineTicks, wholeNumbersBetween,
} from "@/lib/number-line-scale";
import type { FractionNumberLineVisualData, IntegerNumberLineVisualData, NumberLinePlaceQuestion, NumberLineQuestion } from "@/data/activities/year2/lessonEngine";
import { optionText, unwrap } from "@/scripts/content-guards/features";
import { HELPER_HIDDEN_IN_QUIZ, answerOf, containsAnswer, knownFactQuestion, mentions, promptOf } from "@/scripts/content-guards/quiz-help";
import { contextText, type LessonContext } from "@/scripts/content-guards/lesson-context";
import type { Draw, Item } from "@/scripts/content-guards/types";

export type Certainty = "certain" | "check";
export const SCREEN_FAMILIES = ["scale", "printed", "distinct", "repeat"] as const;
export type ScreenFamily = (typeof SCREEN_FAMILIES)[number];
/** `rule` is stable (it is part of the baseline key); `detail` is what the child sees. */
export type ScreenFinding = { family: ScreenFamily; rule: string; certainty: Certainty; detail: string };

const isItem = (value: unknown): value is Item => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && /^[−-]?\d+(\.\d+)?$/.test(value.trim()) ? Number(value.trim().replace("−", "-")) : null);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a));
const onAny = (value: number, marks: readonly number[]) => marks.some((mark) => near(mark, value));
const shown = (values: readonly number[]) => (values.length > 8 ? `${values.slice(0, 4).join(", ")} … ${values.slice(-2).join(", ")} (${values.length} numbers)` : values.join(", "));

/** What the lesson teaches decides whether reading a printed mark is the skill. */
type Intent = { readsNumerals: boolean; readsBetweenMarks: boolean; readsDigital: boolean };
function intentOf(context: LessonContext | undefined): Intent {
  const about = contextText(context);
  return {
    // Ground/Level 1 numeral work: naming the number under a mark is what is taught.
    readsNumerals: /\bnumerals?\b|recogni[sz]e (and name )?numbers|\bname numbers\b|read(ing)? (and writ(e|ing) )?numbers/i.test(about),
    // Reading partial or unmarked graduations: an answer on a printed mark misses the skill.
    readsBetweenMarks: /between the marks|partial|unmarked|unlabell?ed/i.test(about),
    readsDigital: /digital/i.test(about),
  };
}

// ---------- (a) Scales ----------
type Scale = { component: string; labels: readonly number[]; min: number; max: number };

function crowded(scale: Scale): ScreenFinding[] {
  const gaps = scale.labels.length - 1;
  return gaps > MAX_NUMBER_LINE_LABEL_GAPS
    ? [{ family: "scale", rule: `crowded scale · ${scale.component}`, certainty: "certain", detail: `${gaps} numbered gaps from ${scale.min} to ${scale.max}: ${shown(scale.labels)}` }]
    : [];
}

/** A placement target, or the value at a marked point the child reads, judged against the printed numbers and the ends. */
function targetOn(scale: Scale, target: number, how: "placed" | "read", labelCertainty: Certainty): ScreenFinding[] {
  const found: ScreenFinding[] = [];
  if (onAny(target, scale.labels)) {
    found.push({ family: "scale", rule: `answer is a printed number · ${scale.component}`, certainty: labelCertainty, detail: `${how === "placed" ? "places" : "reads"} ${target}; the line prints ${shown(scale.labels)}` });
  }
  if (near(target, scale.min) || near(target, scale.max)) {
    found.push({ family: "scale", rule: `target at the line's end · ${scale.component}`, certainty: "certain", detail: `${target} is the end of the ${scale.min}–${scale.max} line` });
  }
  return found;
}

const startsOnAnswer = (component: string, start: number, answer: number): ScreenFinding[] =>
  near(start, answer) ? [{ family: "scale", rule: `starts on the answer · ${component}`, certainty: "certain", detail: `the ${component === "estimate slider" ? "slider" : "marker"} starts at ${start}, the answer` }] : [];

const ROUNDING = /\bround(ed|ing)?\b|nearest/i;

function numberLineScales(task: Item, draw: Draw, intent: Intent): ScreenFinding[] {
  const found: ScreenFinding[] = [];
  const prompt = text(task.prompt);
  // NumberLineActivity (Levels 2–5 lessons): the flag starts off the line.
  if (task.kind === "number_line" && typeof task.expected === "number") {
    const q = task as unknown as NumberLineQuestion;
    const d = numberLineDisplay(q);
    const scale = { component: "NumberLineActivity", labels: d.labelTicks, min: d.min, max: d.max };
    found.push(...crowded(scale));
    // Rounding lands on a benchmark by design: the child rounds first, then shows it on the line.
    if (q.mode !== "rounding") found.push(...targetOn(scale, q.expected, "placed", ROUNDING.test(prompt) ? "check" : "certain"));
  }
  // NumberLineTap (Level 1 lessons; weekly-quiz number_line questions, whose line is built by app/session/page.tsx).
  if (task.kind === "numberLineTap") {
    const line = isItem(task.line) ? task.line : task;
    const [min, max, target] = [num(line.min), num(line.max), num(line.target)];
    if (min !== null && max !== null && target !== null) {
      const scale = { component: "NumberLineTap", labels: tapLineTicks(min, max).ticks, min, max };
      found.push(...crowded(scale));
      if (ROUNDING.test(prompt)) {
        // The flag chip always prints its target: here that is the rounded answer.
        found.push({ family: "printed", rule: "answer on the flag · NumberLineTap", certainty: "certain", detail: `"${prompt}" — the flag to drag reads ${target}` });
      }
      found.push(...targetOn(scale, target, "placed", "certain"));
    }
  }
  // Ground–Level 2 weekly-quiz picture: "Which number is marked?"
  const picture = isItem(task.visual) && task.visual.type === "number_line" && Array.isArray(task.visual.ticks) ? task.visual : null;
  const marker = picture ? num(picture.marker) : null;
  if (picture && marker !== null) {
    const ticks = (picture.ticks as number[]).filter((tick) => quizLineLabelled(picture as { labels?: number[] }, tick));
    const scale = { component: "quiz number line", labels: ticks, min: Number(picture.min), max: Number(picture.max) };
    found.push(...crowded(scale));
    const answer = num(answerOf(task)) ?? num(isItem(task) && Array.isArray(task.options) && typeof task.correctIndex === "number" ? task.options[task.correctIndex] : null);
    if (answer !== null && near(answer, marker)) found.push(...targetOn(scale, marker, "read", intent.readsNumerals ? "check" : "certain"));
  }
  // IntegerNumberLineVisual (Level 6): dots for a marker, highlights, a start and a landing point.
  for (const visual of integerVisuals(task)) {
    const layout = integerLineLayout(visual);
    const scale = { component: "IntegerNumberLineVisual", labels: layout.labelled, min: layout.min, max: layout.max };
    found.push(...crowded(scale));
    const answer = num(answerOf(task));
    if (answer === null) continue;
    for (const point of [layout.markerValue, layout.endValue]) {
      if (point !== undefined && near(point, answer)) found.push(...targetOn(scale, answer, "read", intent.readsNumerals ? "check" : "certain"));
    }
    // A move question that starts on its answer moves nowhere (a "where did it start" question asks for the start).
    if (layout.startValue !== undefined && layout.movement && !/\bstart(ed)?\b.*\?$/i.test(prompt)) found.push(...startsOnAnswer("IntegerNumberLineVisual", layout.startValue, answer));
  }
  // FractionNumberLineVisual (Levels 6–7): only whole numbers are printed under the marks.
  const fractionLine = isItem(task.visual) && task.visual.type === "fraction_number_line" ? (task.visual as unknown as FractionNumberLineVisualData) : null;
  if (fractionLine) {
    const { min, max } = fractionLineRange(fractionLine);
    const wholes = wholeNumbersBetween(min, max);
    const scale = { component: "FractionNumberLineVisual", labels: wholes, min, max };
    found.push(...crowded(scale));
    const answer = num(answerOf(task));
    const jump = fractionLine.jumps;
    // "Start at P. Move 1/2 to the right": the "?" is drawn where the child lands.
    if (jump && answer !== null && near(answer, jump.start + jump.step * jump.count)) found.push(...targetOn(scale, answer, "read", "certain").filter((f) => f.rule.startsWith("answer")));
  }
  // NumberLinePlace (Levels 4–5 fractions): 0 and the last whole are the only numbers printed.
  if (task.kind === "number_line_place" && task.mode === "place_fraction") {
    const q = task as unknown as NumberLinePlaceQuestion;
    const { target, maxWhole } = fractionPlaceLine(q);
    if (Number.isFinite(target.value)) found.push(...targetOn({ component: "NumberLinePlace", labels: [0, maxWhole], min: 0, max: maxWhole }, target.value, "placed", "certain").filter((f) => f.rule.startsWith("target")));
    // No caller passes renderMode, so the lesson's Visual Support bar (shaded to the target) shows everywhere.
    if (q.showSupportModel !== false) {
      found.push({ family: "printed", rule: "support bar shaded to the target · NumberLinePlace", certainty: draw.src === "quiz" ? "certain" : "check", detail: `"${prompt}" — the Visual Support bar is labelled ${q.targetFraction} and shaded to it` });
    }
  }
  // Level 8 diagrams and the Level 6 coordinate grid: crowding only (reading a graph or an interval is the skill).
  const level8 = [task.number8Visual, task.algebra8Visual].find(isItem);
  if (level8?.kind === "numberline") {
    const v = level8 as { min: number; max: number; step: number; labelTicks?: boolean };
    found.push(...crowded({ component: "Level 8 number line", labels: level8LineTicks(v).labelled, min: v.min, max: v.max }));
  }
  if (level8?.kind === "inequality") {
    const v = level8 as { min: number; max: number };
    found.push(...crowded({ component: "Level 8 inequality line", labels: inequalityLineTicks(v).labelled, min: v.min, max: v.max }));
  }
  if (level8?.kind === "graph") {
    const v = level8 as { xMin: number; xMax: number; yMin: number; yMax: number; yStep?: number };
    const { xs, ys } = graphAxisTicks(v);
    found.push(...crowded({ component: "Level 8 graph x-axis", labels: xs, min: v.xMin, max: v.xMax }), ...crowded({ component: "Level 8 graph y-axis", labels: ys, min: v.yMin, max: v.yMax }));
  }
  if (isItem(task.visual) && task.visual.type === "cartesian_grid") {
    const v = task.visual as { xMin: number; xMax: number; yMin: number; yMax: number };
    found.push(...crowded({ component: "CartesianGridVisual x-axis", labels: integerTicks(v.xMin, v.xMax), min: v.xMin, max: v.xMax }), ...crowded({ component: "CartesianGridVisual y-axis", labels: integerTicks(v.yMin, v.yMax), min: v.yMin, max: v.yMax }));
  }
  return found;
}

function integerVisuals(task: Item): IntegerNumberLineVisualData[] {
  const visual = isItem(task.visual) ? task.visual : null;
  return [visual, visual && isItem(visual.numberLine) ? visual.numberLine : null]
    .filter((v): v is Item => isItem(v) && v.type === "integer_number_line")
    .map((v) => v as unknown as IntegerNumberLineVisualData);
}

/** Measurelands instruments. Reading a labelled mark is taught at Levels 2–3; reading between the marks from Level 4. */
function instrumentScales(task: Item, intent: Intent): ScreenFinding[] {
  const found: ScreenFinding[] = [];
  const readCertainty: Certainty = intent.readsBetweenMarks ? "certain" : "check";
  const readOut = (component: string, value: number, unit: string): ScreenFinding[] => [{
    family: "printed", rule: `digital readout prints the answer · ${component}`, certainty: intent.readsDigital ? "check" : "certain", detail: `the display reads ${value} ${unit}`,
  }];
  if (task.kind === "capacity" && task.scene === "readJug" && isItem(task.jug)) {
    const jug = task.jug as { value: number; unit: "mL" | "L"; max: number; majorStep: number };
    const labels = jugMarks(jug.max, jug.majorStep, jugMinorStep(jug.unit, task.precision === true)).filter((mark) => mark.major).map((mark) => mark.value);
    const scale = { component: "MeasurelandsJug", labels, min: 0, max: jug.max };
    found.push(...crowded(scale), ...targetOn(scale, jug.value, "read", readCertainty).filter((f) => f.rule.startsWith("answer")));
  }
  if (task.kind === "temperature" && task.scene === "read" && typeof task.value === "number") {
    if (task.display === "digital") found.push(...readOut("MeasurelandsThermometer", task.value, "°C"));
    // The card never passes min or max: every Level 4 thermometer is 0–50.
    else found.push(...targetOn({ component: "MeasurelandsThermometer", labels: thermometerLabels(), min: 0, max: 50 }, task.value, "read", readCertainty).filter((f) => f.rule.startsWith("answer")));
  }
  if (task.kind === "massScale" && task.scene === "read" && isItem(task.object)) {
    const item = task.object as { mass: number; unit: "g" | "kg" };
    const precision = task.precision === true;
    // The dial the card draws: Level 3 reads every kilogram on the 0-20 kg dial (task.dialMass).
    const config = massScaleConfig(item.unit, typeof task.dialMass === "number" ? task.dialMass : item.mass, precision);
    if (massScaleDisplay(item.unit, precision, task.scaleType as "dial" | "digital" | undefined) === "digital") found.push(...readOut("MeasurelandsScale", item.mass, item.unit));
    else {
      const labels = dialLabels(config.max, config.majorStep);
      found.push(...targetOn({ component: "MeasurelandsScale dial", labels, min: 0, max: config.max }, item.mass, "read", readCertainty).filter((f) => f.rule.startsWith("answer")));
      // The dial is a full circle: a reading of max points at the printed 0.
      if (near(item.mass, config.max)) found.push({ family: "scale", rule: "needle on 0 at full scale · MeasurelandsScale dial", certainty: "certain", detail: `${item.mass} ${item.unit} on a 0–${config.max} dial points at the printed 0` });
    }
  }
  if (task.kind === "metricConvert" && (task.scene === "labRead" || task.scene === "labSet")) {
    const { marks } = labScale(Number(task.scaleMax ?? 2000), Number(task.scaleStep ?? 50));
    found.push(...crowded({ component: "MeasurelandsLabInstrument", labels: marks.filter((m) => m.major).map((m) => m.value), min: 0, max: Number(task.scaleMax ?? 2000) }));
    // labSet starts at 0, so only a target of 0 would start on the answer.
    if (task.scene === "labSet" && typeof task.targetOnScale === "number") found.push(...startsOnAnswer("MeasurelandsLabInstrument", 0, task.targetOnScale));
  }
  if (task.kind === "measurePath" && task.scene === "estimateSlider") {
    const slider = estimateSlider(task as Parameters<typeof estimateSlider>[0]);
    found.push(...startsOnAnswer("estimate slider", slider.start, slider.actual));
  }
  return found;
}

// ---------- (b) Printed answers ----------
const HINT_KEYS = ["hint", "hintText", "tip", "supportText", "coaching", "coachText", "coachLine", "strategyClue", "strategyHint"];
const LABEL_KEYS = new Set(["label", "caption", "title", "subtitle", "statement", "note", "noteText", "visualLabel", "totalLabel", "description", "cardLabel", "startLabel", "conversionLabel", "answerLabel"]);
/** Labels on a picture, not the data it shows: card tokens and known facts are the question's own data. */
function pictureLabels(value: unknown, path: string, depth: number, out: Array<[string, string]>) {
  if (depth > 3 || !isItem(value)) return;
  for (const [key, field] of Object.entries(value)) {
    if (LABEL_KEYS.has(key) && text(field)) out.push([`${path}.${key}`, text(field)]);
    else if (isItem(field)) pictureLabels(field, `${path}.${key}`, depth + 1, out);
  }
}
const VISUAL_KEY = /^(visual|[a-z0-9]+Visual)$/;

function printedAnswers(task: Item, item: Item, draw: Draw): ScreenFinding[] {
  const answer = answerOf(task) ?? answerOf(item);
  if (!answer || knownFactQuestion(task)) return [];
  const prompt = promptOf(task, item);
  // A value the prompt gives (the number being placed, data being compared, a known fact) is not given
  // away by a label that repeats it. The prompt itself is judged only for rounding a number that is
  // already rounded: elsewhere a prompt number that equals the answer is the lesson's design (a fact
  // family, a turn that keeps an angle, a commutative sentence).
  if (stated(prompt, answer)) return alreadyRounded(prompt, answer);
  const places: Array<[string, string]> = [];
  const helper = text(task.helper);
  if (helper && (draw.src === "lesson" || !HELPER_HIDDEN_IN_QUIZ.has(text(task.kind)))) places.push(["helper", helper]);
  for (const key of HINT_KEYS) if (text(task[key])) places.push([key, text(task[key])]);
  if (text(task.placeholder)) places.push(["placeholder", text(task.placeholder)]);
  if (text(task.statement)) places.push(["statement", text(task.statement)]);
  for (const [key, value] of Object.entries(task)) {
    if (!VISUAL_KEY.test(key) || !isItem(value)) continue;
    // Several marked points are data being compared or ordered; one point carrying the answer gives it away.
    const markers = Array.isArray(value.markers) ? value.markers.filter(isItem) : [];
    if (markers.length === 1 && text(markers[0]!.label)) places.push([`${key}.markers.label`, text(markers[0]!.label)]);
    const points = Array.isArray(value.points) ? value.points.filter(isItem) : [];
    if (points.length === 1 && text(points[0]!.label)) places.push([`${key}.points.label`, text(points[0]!.label)]);
    pictureLabels(value, key, 0, places);
  }
  const numeric = NUMERIC.test(answer);
  const asksPercent = /percent|%\s*\??$/i.test(prompt);
  return places
    .filter(([where, shownText]) => numeric
      // A number shown as a percentage is not a money or count answer ("The remaining 80% costs $64": the answer is $80).
      ? answer.length >= 2 && (containsAnswer(shownText, answer) || (stated(shownText, answer) && (shownText.match(/\d+(\.\d+)?/g) ?? []).length <= 2)) && (asksPercent || !new RegExp(`${escape(answer)}\\s*%`).test(shownText))
      // A word answer ("Quadrant I") is judged only when it is long enough to be a real tell, never in a placeholder.
      : answer.length >= 6 && where !== "placeholder" && stated(shownText, answer))
    .map(([where, shownText]) => ({
      family: "printed" as const, rule: `answer in the ${where.replace(/^([a-z0-9]+Visual|visual)\.?/i, "picture ").replace(/\./g, " ").trim()}`,
      // Lessons may show a worked line on purpose, and a word in a title may name the choices; a quiz never shows a number.
      certainty: numeric && (draw.src === "quiz" || !/^(helper|hint|tip|supportText|strategy)/.test(where)) ? "certain" as const : "check" as const,
      detail: `shows "${shownText}"; the answer is ${answer}`,
    }));
}

const NUMERIC = /^[−-]?(\d[\d,]*(\.\d+)?|\d+\s*\/\s*\d+)$/;
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The answer appears in the text as a whole value; a full stop after it ends the sentence. */
function stated(shownText: string, answer: string): boolean {
  return mentions(shownText, answer) || new RegExp(`(^|[^\\w.])${escape(answer)}\\.(?!\\d)`).test(shownText);
}

/** "What is 80 rounded to the nearest 10?": the number to round is already the answer. */
function alreadyRounded(prompt: string, answer: string): ScreenFinding[] {
  const rounded = /\bround(?:ed)?\s+\$?([\d,]+(?:\.\d+)?)|\b([\d,]+(?:\.\d+)?)\s+rounded\b/i.exec(prompt);
  const value = rounded ? Number((rounded[1] ?? rounded[2])!.replace(/,/g, "")) : NaN;
  return near(value, Number(answer.replace(/,/g, "")))
    ? [{ family: "printed", rule: "the number is already rounded", certainty: "check", detail: `"${prompt.slice(0, 120)}" — ${answer} is already rounded` }]
    : [];
}

// ---------- (c) The only distinct option ----------
const OPTION_LISTS = ["options", "textOptions", "choices", "displayOptions", "unitOptions", "numberOptions"];
const CORRECT_IDS = ["correctOptionId", "correctChoiceId", "answerId"];
const CORRECT_VALUES = ["correctOption", "correctTextOption", "correctDisplay", "correctNumber", "correctAnswer", "answer", "answerValue", "correctLabel"];

function optionWords(option: unknown): string | null {
  const plain = optionText(option);
  if (plain !== null) return plain;
  if (!isItem(option)) return null;
  for (const key of ["numeral", "word", "name"]) if (typeof option[key] === "string" || typeof option[key] === "number") return String(option[key]);
  return null;
}

/** The options a child chooses from and which one is right; null when it cannot be read or they are pictures. */
export function choiceOf(task: Item): { texts: string[]; correct: number } | null {
  const list = OPTION_LISTS.map((key) => task[key]).find((value): value is unknown[] => Array.isArray(value) && value.length >= 3);
  if (!list) return null;
  const texts = list.map(optionWords);
  if (texts.some((t) => t === null || !t.trim())) return null;
  let correct = typeof task.correctIndex === "number" ? task.correctIndex : -1;
  const ids = [...CORRECT_IDS.map((key) => task[key]), ...(Array.isArray(task.correctOptionIds) && task.correctOptionIds.length === 1 ? task.correctOptionIds : [])];
  for (const id of ids) if (correct < 0 && id != null) correct = list.findIndex((option) => isItem(option) && option.id === id);
  for (const key of CORRECT_VALUES) if (correct < 0 && (typeof task[key] === "string" || typeof task[key] === "number")) correct = texts.findIndex((t) => t === String(task[key]));
  const flagged = list.flatMap((option, i) => (isItem(option) && option.correct === true ? [i] : []));
  if (correct < 0 && flagged.length === 1) correct = flagged[0]!;
  return correct >= 0 && correct < texts.length ? { texts: texts as string[], correct } : null;
}

const BARE_NUMBER = /^[−-]?\d[\d,]*(\.\d+)?$/;
const WHOLE = /^[−-]?\d[\d,]*$/;
const FRACTION = /^[−-]?(\d+\s+)?\d+\s*\/\s*\d+$/;
const WITH_UNIT = /^[−-]?\$?\d[\d,]*(\.\d+)?\s*(%|°C?|[a-zA-Zµ]{1,3}[²³]?|hours?|minutes?|seconds?|days?|weeks?|months?|years?|litres?|metres?|grams?)$/;

function distinctOption(task: Item): ScreenFinding[] {
  const choice = choiceOf(task);
  if (!choice) return [];
  const right = choice.texts[choice.correct]!.trim();
  const others = choice.texts.filter((_, i) => i !== choice.correct).map((t) => t.trim());
  const finding = (rule: string, certainty: Certainty): ScreenFinding[] => [{ family: "distinct", rule, certainty, detail: `"${right}" among ${others.map((o) => `"${o}"`).join(", ")}` }];
  if (WITH_UNIT.test(right) && others.every((o) => BARE_NUMBER.test(o))) return finding("only option with a unit", "certain");
  // The benchmarks 0, 1/2 and 1 are a natural set: the half is not a tell there.
  if (FRACTION.test(right) && others.every((o) => WHOLE.test(o))) return finding("only fraction among whole numbers", others.every((o) => o === "0" || o === "1") ? "check" : "certain");
  if (/\./.test(right) && BARE_NUMBER.test(right) && others.every((o) => WHOLE.test(o))) return finding("only decimal among whole numbers", "check");
  // Word options: the right one is much longer than every other (it was written with more care).
  if (!BARE_NUMBER.test(right) && /[a-z]{3,}/i.test(right)) {
    const longest = Math.max(...others.map((o) => o.length));
    if (right.length >= 2 * longest && right.length - longest >= 20) return finding("only long option", "certain");
    if (right.length >= 1.5 * longest && right.length - longest >= 12) return finding("only long option", "check");
  }
  return [];
}

/** Every screen giveaway one lesson task or quiz question shows (repeats are found per quiz build in collect-level.ts). */
export function screenGiveawaysOf(draw: Draw, context: LessonContext | undefined): ScreenFinding[] {
  const task = unwrap(draw.item);
  const intent = intentOf(context);
  const found = [...numberLineScales(task, draw, intent), ...instrumentScales(task, intent), ...printedAnswers(task, draw.item, draw), ...distinctOption(task)];
  const seen = new Set<string>();
  return found.filter((f) => !seen.has(f.rule) && seen.add(f.rule));
}

/** A question as the child sees it, for repeat checks: ids, tags and lesson numbers are not shown. */
const HIDDEN_FIELDS = new Set(["id", "lessonNumber", "lessonTag", "sourceLessonId", "lessonId", "skill", "slot"]);
export const shownQuestion = (item: Item): Item => Object.fromEntries(Object.entries(item).filter(([key]) => !HIDDEN_FIELDS.has(key)));
