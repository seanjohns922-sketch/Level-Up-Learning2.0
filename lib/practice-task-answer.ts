// What a child sees as "Your answer", "Correct answer" and the reason, for any practice task:
// shared by the lesson wrong-answer sheet and every weekly quiz review.
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { level1Answer } from "@/lib/level1-answer";
import { isStarpathGridTask, starpathGridAnswer } from "@/lib/starpath-answer-words";
import { compositeAnswerWords } from "@/data/activities/starpath/level4/composite";
import { POUR_SAME_ID } from "@/data/activities/prepMeasurelands/pour";
import { angleFigureWords, angleTurnWords, RIGHT_ANGLE_COMPARE_WORDS } from "@/lib/measurelands-level3-hands-on";
import { fmt24, fmtDur, fmtTime } from "@/lib/clock-words";
import { convert, fmt, measureOf } from "@/data/activities/year6Measurelands/metricLadders";

// Option cards report the chosen option's id ("n20", "b"); the child should see its label.
/** A measuring path in words: "Snake, 7 blocks". */
export function measurePathLabel(path: { length: number; unitLabel: string; objectLabel?: string }): string {
  return `${path.objectLabel ? `${path.objectLabel}, ` : ""}${path.length} ${path.unitLabel}`;
}

/** What is wrong with a row of measuring units, as the card's buttons say it. */
export const MEASURE_FLAW_LABEL = { none: "Nothing wrong", gap: "Gap", overlap: "Overlap" } as const;

/** Each explorer's measuring attempt is lettered on the card: Explorer A, Explorer B, … */
export function explorerLabel(index: number): string {
  return `Explorer ${String.fromCharCode(65 + index)}`;
}

const capitalised = (word: string) => `${word[0]!.toUpperCase()}${word.slice(1)}`;

/**
 * An option id as a child reads it: its label, else its shape ("Triangle") or direction ("Left");
 * a route step reads "Step 2, up", as its correct answer does. Null when the id is not one of the
 * task's options or steps.
 */
export function readableOptionLabel(task: PracticeTask, id: string): string | null {
  const { options, steps } = task as { options?: unknown; steps?: unknown };
  const option = Array.isArray(options)
    ? (options.find((candidate) => typeof candidate === "object" && candidate !== null && String((candidate as { id?: unknown }).id) === id) as { label?: unknown; shape?: unknown; direction?: unknown } | undefined)
    : undefined;
  if (option) {
    if (typeof option.label === "string") return option.label;
    if (typeof option.shape === "string") return capitalised(option.shape);
    if (typeof option.direction === "string") return capitalised(option.direction);
  }
  if (Array.isArray(steps)) {
    const index = steps.findIndex((step) => (step as { id?: unknown }).id === id);
    const direction = (steps[index] as { direction?: unknown } | undefined)?.direction;
    if (index >= 0 && typeof direction === "string") return `Step ${index + 1}, ${direction}`;
  }
  return null;
}

export function chosenOptionLabel(task: PracticeTask, answer: string): string {
  return readableOptionLabel(task, answer) ?? protractorAnswerWords(task).get(answer) ?? answer;
}

/** Protractor (Measurelands angles) answers in the card's own words: a degree choice "45" is "45°", and Professor Gauge's estimate is "Sensible" or "Not sensible". */
const SENSIBLE_WORDS = (sensible: boolean) => (sensible ? "Sensible" : "Not sensible");
function protractorAnswerWords(task: PracticeTask | undefined): Map<string, string> {
  const words = new Map<string, string>();
  if (task?.kind !== "protractor") return words;
  for (const option of task.options ?? []) words.set(String(option), `${option}°`);
  if (task.scene === "guess") { words.set("true", SENSIBLE_WORDS(true)); words.set("false", SENSIBLE_WORDS(false)); }
  return words;
}

/** A protractor task's right answer: always with its degree sign (ML5-J01), or Gauge's estimate judged. */
function protractorCorrectAnswer(task: Extract<PracticeTask, { kind: "protractor" }>): string | null {
  if (task.scene === "guess" && typeof task.sensible === "boolean") return SENSIBLE_WORDS(task.sensible);
  if (task.scene === "mistake" && task.correctReason) return task.correctReason;
  if (typeof task.correctOption === "number") return `${task.correctOption}°`;
  if (typeof task.targetDeg === "number") return `${task.targetDeg}°`;
  return null;
}

/** A missing-angle task's right answer with its degree sign tight to the number ("100°"), or Gauge's mistake named. */
function angleReasonCorrectAnswer(task: Extract<PracticeTask, { kind: "angleReason" }>): string | null {
  if (task.scene === "mistake") return task.correctReason ?? null;
  const degrees = task.scene === "which" ? task.correctNumber : task.answerDeg;
  return typeof degrees === "number" ? `${degrees}°` : null;
}

/** [response]: the child's answer, for the few tasks whose right answer depends on it (a chosen sorting rule). */
export function getPracticeTaskCorrectAnswer(task: PracticeTask, response?: string | null): string | null {
  const level1 = level1Answer(task, response);
  if (level1) return level1;
  if (isStarpathGridTask(task)) return starpathGridAnswer(task);
  if (task.kind === "starpathComposite") return compositeAnswerWords(task);
  if (task.kind === "mcq") return task.answer ?? null;
  if (task.kind === "angleReason") return angleReasonCorrectAnswer(task);
  // Level 6 cross-sections: the right choice by name ("Circle"), not its option id.
  if (task.kind === "starpathCrossSection") return task.correctOptionIds.map((id) => readableOptionLabel(task, id) ?? id).join(", ") || null;
  if (task.kind === "protractor") return protractorCorrectAnswer(task);
  if (task.kind === "count") return String(task.count);
  if (task.kind === "order3") return task.direction === "ASC"
    ? [...task.numbers].sort((a, b) => a - b).join(", ")
    : [...task.numbers].sort((a, b) => b - a).join(", ");
  if (task.kind === "audioPick") return String(task.targetNumber);
  if (task.kind === "numberHunt") return String(task.targetNumber);
  if (task.kind === "groupCountVisual") return String(task.answer);
  if (task.kind === "groundMatch") return String(task.targetNumber);
  if (task.kind === "groundCollect") return String(task.targetNumber);
  if (task.kind === "groundBuild") return String(task.targetNumber);
  if (task.kind === "groundFlash") return String(task.targetNumber);
  if (task.kind === "groundGrowingCount") return String(task.targetNumber);
  if (task.kind === "groundHunt") return String(task.targetNumber);
  if (task.kind === "groundOrderTap") return String(task.targetNumber);
  if (task.kind === "groundSequence") return String(task.targetNumber);
  if (task.kind === "groundTapCount") return String(task.targetNumber);
  if (task.kind === "groundMoveCount") return String(task.targetNumber);
  if (task.kind === "groundFeed") return String(task.targetNumber);
  if (task.kind === "groundSoundCount") return String(task.targetNumber);
  if (task.kind === "starpathShapeMatch") return task.targetShape;
  if (task.kind === "starpathShapeCompare") return task.answer;
  if (task.kind === "starpathShapeSort") return `${task.shape} planet`;
  if (task.kind === "starpathShapeScene") return task.correctObjectId;
  if (task.kind === "starpathObjectShape") return task.targetShape;
  if (task.kind === "starpathShapeName") return task.shape;
  if (task.kind === "starpathShapeTapAll") return `every ${task.targetShape}`;
  if (task.kind === "starpathOddOneOut") {
    return task.options.find((option) => option.id === task.oddOptionId)?.shape ?? "the odd shape";
  }
  if (task.kind === "starpathCollectMission") {
    return task.requests.map((request) => `${request.count} ${request.shape}`).join(", ");
  }
  if (task.kind === "starpathFinishPicture") {
    return task.options.find((option) => option.id === task.correctOptionId)?.shape ?? "missing shape";
  }
  if (task.kind === "starpathShapeBuilder") return task.objectId;
  if (task.kind === "starpathBuildShapeIdentify") return task.targetShapes.join(", ");
  if (task.kind === "starpathBuildMatch") {
    return task.options.find((option) => option.id === task.correctOptionId)?.objectId ?? "matching build";
  }
  if (task.kind === "starpathSpaceMuseum") {
    return task.options.find((option) => option.id === task.correctOptionId)?.objectId ?? "museum picture";
  }
  if (task.kind === "starpathShapeDisguise") return task.shape;
  if (task.kind === "starpathShapeFaceOff") {
    return task.options.find((option) => option.id === task.correctOptionId)?.label ?? "comparison";
  }
  if (task.kind === "starpathMysteryShape") {
    const correctOption = task.options.find(
      (option) => option.id === task.correctOptionId
    );
    if (!correctOption) return "mystery shape";
    return task.mode === "label-repair"
      ? `${correctOption.shape} labelled ${correctOption.label}`
      : correctOption.label;
  }
  if (task.kind === "measurementCompare") {
    if (task.correctOptionId === POUR_SAME_ID && task.scene === "pour") return "They hold the same";
    if (task.scene === "order" && task.orderedIds?.length) {
      return task.orderedIds.map((id, index) => {
        const words = measureObjectWords(task.objects, id) ?? id;
        return index ? words.charAt(0).toLowerCase() + words.slice(1) : words;
      }).join(", then ");
    }
    return measureObjectWords(task.objects, task.correctOptionId) ?? task.correctOptionId;
  }
  if (task.kind === "measurePath") {
    if (task.scene === "estimateLonger") {
      return task.estimatePair?.find((item) => item.id === task.correctItemId)?.label ?? task.correctItemId ?? null;
    }
    if (typeof task.correctAnswer === "number") return `${task.correctAnswer} small blocks`;
    if (task.correctPathId) {
      const path = task.paths?.find((item) => item.id === task.correctPathId);
      return path ? measurePathLabel(path) : null;
    }
  }
  if (task.kind === "measureValidity") {
    if (task.scene === "choose") {
      const index = task.arrangements?.findIndex((item) => item.id === task.correctArrangementId) ?? -1;
      return index >= 0 ? explorerLabel(index) : null;
    }
    if (task.scene === "diagnose") return MEASURE_FLAW_LABEL[task.flaw ?? "none"];
  }
  if (task.kind === "toolChoice") {
    if (task.correctToolId) {
      return task.tools?.find((item) => item.id === task.correctToolId)?.label ?? task.correctToolId;
    }
    if (task.correctReason) return task.correctReason;
    if (typeof task.correctCount === "number") return String(task.correctCount);
  }
  if (task.kind === "analogClock") {
    const option = task.options?.find((item) => item.id === task.correctOptionId);
    if (option) return option.label;
    if (task.targetMinute === 0) return `${task.targetHour} o'clock`;
    if (task.targetMinute === 30) return `Half past ${task.targetHour}`;
    if (task.targetMinute === 15) return `Quarter past ${task.targetHour}`;
    return `Quarter to ${task.targetHour === 12 ? 1 : task.targetHour + 1}`;
  }
  // Chance Hollow — reveal the real answer on a wrong attempt, across the realm.
  if (task.kind === "chanceScalePortal") {
    const pct = Math.round(task.targetValue * 100);
    const dec = String(Number(task.targetValue.toFixed(2)));
    return task.displayMode === "percent" ? `${pct}%` : task.displayMode === "decimal" ? dec : `${dec} (${pct}%)`;
  }
  if (task.kind === "chanceFormMatch") {
    const correct = task.options.filter((option) => option.correct).map((option) => option.label);
    return correct.length ? correct.join(" and ") : null;
  }
  if (task.kind === "chanceProbabilityForge") return `${task.targetWinning}/${task.total}`;
  if (task.kind === "chanceSimulationLab") {
    const first = task.stages[0] ?? 0;
    const expected = Math.round((first * task.winning) / task.total);
    return `${expected} ${task.targetName} in ${first} trials`;
  }
  if (task.kind === "chanceModelDebugger") {
    return task.machines.find((machine) => machine.id === task.answerId)?.title ?? null;
  }
  if (task.kind === "chanceMasterTrial") {
    const probability = task.targetWinning / task.total;
    const expected = Math.round(task.trials * probability);
    return `${Math.round(probability * 100)}% chance — about ${expected} wins in ${task.trials} trials`;
  }
  if (task.kind === "chanceDiceRace") {
    return task.choices.find((choice) => choice.id === task.answerId)?.label ?? null;
  }
  if (task.kind === "chancePredictCount") {
    const targetCount = task.wedges.filter((wedge) => wedge === task.targetKey).length;
    const expected = Math.round((task.spins * targetCount) / Math.max(1, task.wedges.length));
    return `about ${expected} of ${task.spins} spins`;
  }
  if (task.kind === "chanceCompare") return task.answer ?? null;
  if (task.kind === "chanceDependentDraw") return task.answer ?? null;
  // Level 4 "Which ruler measures the side correctly?": the right ruler, named by the reading beside it.
  if (task.kind === "rulerMeasure" && task.scene === "whichRuler") {
    const right = task.rulerOptions?.find((option) => option.correct);
    if (right) return `The ruler that reads ${right.claim} cm`;
  }
  // "How much longer is the spoon?" is answered with the difference, not the longer object's name.
  if (task.kind === "rulerMeasure" && typeof task.correctDifference === "number") return `${task.correctDifference} cm`;
  // "Where should we start measuring?": the mark, in words.
  if (task.kind === "rulerMeasure" && task.scene === "startZero" && typeof task.correctTick === "number") return `The ${task.correctTick} mark`;
  const level3 = measurementLevel3Answer(task);
  if (level3) return level3;
  const upper = measurementLevel4to6Answer(task);
  if (upper) return upper;
  // A ruler reading is a length in centimetres: "13 cm", not "13".
  if (task.kind === "rulerMeasure" && typeof task.correctAnswer === "number") return `${task.correctAnswer} cm`;
  if (task.kind === "perimeterCalc") return perimeterAnswer(task);
  const genericTask = task as Record<string, unknown>;
  for (const key of ["correctAnswer", "answer", "correctOption", "correctLabel", "correctReason", "targetNumber", "targetDeg"]) {
    const value = genericTask[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return key === "targetDeg" ? `${value}°` : String(value);
    }
  }
  return statisticaChoiceAnswer(task);
}

/**
 * A lesson order marked tap by tap, as "Your answer" when a tap is wrong: the order the child had built,
 * ending with the wrong pick ("Angle B first", "Pencil, then crayon"), never "Then angle A" (LATER-039).
 */
export function orderSoFarWords(picks: readonly string[]): string {
  const words = picks.length === 1 ? `${picks[0]} first` : picks.join(", then ");
  return capitalised(words);
}

const SIZE_WORDS: Record<string, readonly [string, string]> = {
  length: ["short", "long"], height: ["short", "tall"], mass: ["light", "heavy"], capacity: ["small", "big"],
};

/**
 * A compared object in words: its label, or, when the card shows the same object in different sizes
 * ("Vine", "Vine", "Vine"), its size too: "Short vine", "Medium vine", "Long vine" (LATER-033).
 */
export function measureObjectWords(objects: readonly { id: string; label: string; compareValue: number; axis?: string }[], id: string | undefined): string | null {
  const object = objects.find((item) => item.id === id);
  if (!object) return null;
  const sizes = [...new Set(objects.filter((item) => item.label === object.label).map((item) => item.compareValue))].sort((a, b) => a - b);
  if (sizes.length < 2) return object.label;
  const [small, big] = SIZE_WORDS[object.axis ?? ""] ?? ["small", "big"];
  const rank = sizes.indexOf(object.compareValue);
  const size = rank === 0 ? small : rank === sizes.length - 1 ? big : "medium";
  return `${capitalised(size)} ${object.label.toLowerCase()}`;
}

/** Level 3 Measurelands answers that are a choice of pictures, a sort or an order, in words. */
function measurementLevel3Answer(task: PracticeTask): string | null {
  const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  if (task.kind === "massScale" && task.scene === "match" && task.scales) {
    const index = task.scales.findIndex((scale) => scale.id === task.correctOptionId);
    const scale = task.scales[index];
    return scale ? `Scale ${String.fromCharCode(65 + index)} (${scale.mass} ${scale.unit})` : null;
  }
  if (task.kind === "massScale" && task.scene === "order" && task.orderedLabels?.length) return `Lightest first: ${task.orderedLabels.join(", then ")}`;
  // Level 3 "What's wrong?" with Professor Gauge's reading: the right choice ("Started at the wrong mark.").
  // Level 4's precision checks are left as they are.
  if (task.kind === "rulerMeasure" && task.correctDetectiveAnswer && !task.precision) return task.correctDetectiveAnswer;
  if (task.kind === "massUnit" && task.scene === "sort" && task.items?.length) {
    const sorted = (unit: "g" | "kg") => task.items!.filter((item) => item.unit === unit).map((item) => item.label).join(", ");
    return `Grams: ${sorted("g")}. Kilograms: ${sorted("kg")}.`;
  }
  if (task.kind === "angleQuest" && task.scene === "pickAngle") {
    const right = task.figures?.find((figure) => figure.id === task.correctId);
    return right ? angleFigureWords(right, task.figures!.every((figure) => (figure.kind ?? "angle") === "angle")) : null;
  }
  // "What type of angle is it?": the angle's name starts with a capital ("Obtuse"), as the child's pick does.
  if (task.kind === "angleQuest" && task.scene === "classify" && task.correctOption) return capital(task.correctOption);
  if (task.kind === "angleQuest" && task.scene === "compareRight" && task.correctCompare) return RIGHT_ANGLE_COMPARE_WORDS[task.correctCompare];
  if (task.kind === "angleQuest" && task.scene === "order" && task.figures?.length) {
    // Lettered angles (Level 3) are named by letter: "Angle B, then angle A, then angle C".
    return capital([...task.figures].sort((a, b) => (a.turn ?? 0) - (b.turn ?? 0)).map((figure) => (figure.label ? `angle ${figure.label}` : angleTurnWords(figure.turn ?? 0))).join(", then "));
  }
  return null;
}

/** "The shaded inside" for an area picture: what a child sees in the picture they should have picked. */
export const AREA_FILL_WORDS = { inside: "The whole inside covered", edge: "Only the edge", partial: "Only part of the inside" } as const;

/** A split of an L-shape in words: "A cut across, 2 squares down" or "A cut down, 3 squares in". */
export const areaSplitWords = (split: { orient: "h" | "v"; pos: number }) =>
  split.orient === "h" ? `A cut across, ${split.pos} squares down` : `A cut down, ${split.pos} squares in`;

/** A timetable service in words, as the review and the card's "Your answer" name it: "Ranger 2 (leaves 08:55)". */
export const timetableRowWords = (row: { route: string; departMin: number }) => `${row.route} (leaves ${fmt24(row.departMin)})`;

/** The fence round an area card's shape: the outline of its grid, as the card draws and marks it. */
export const areaShapePerimeter = (shape: { gridW: number; gridH: number }) => 2 * (shape.gridW + shape.gridH);

/**
 * Level 4-6 Measurelands answers that are a reading, a picture, an order or a time, in words with their unit
 * ("300 mL", "19°C", "The notepad", "9:55 am"), so no review says "See the worked example" (LATER-035, 042).
 */
function measurementLevel4to6Answer(task: PracticeTask): string | null {
  const withUnit = (value: number | undefined, unit: string | undefined) => (value === undefined ? null : unit ? `${value} ${unit}` : String(value));
  const cellCount = (shape: { cells: unknown[] }) => shape.cells.length;
  switch (task.kind) {
    case "rulerMeasure":
      if (task.scene === "measure" && task.correctDetectiveAnswer) return task.correctDetectiveAnswer;
      if (task.scene === "order" && task.orderObjects?.length) return [...task.orderObjects].sort((a, b) => a.lengthCm - b.lengthCm).map((item) => item.label).join(", ");
      if (task.scene === "spotWrong") {
        const wrong = task.claimObjects?.find((item) => item.isWrong);
        return wrong ? `The ${wrong.label}: it is ${wrong.lengthCm} cm, not ${wrong.claim} cm` : null;
      }
      return null;
    case "capacity":
      if (task.scene === "readJug") return withUnit(task.correctNumber, task.readUnit ?? task.jug?.unit);
      if (task.scene === "matchJug") {
        const jug = task.jugs?.find((item) => item.id === task.correctJugId);
        return jug ? `The jug filled to ${jug.value} ${jug.unit}` : null;
      }
      return null;
    case "temperature":
      if (task.scene === "read" && typeof task.correctNumber === "number") return `${task.correctNumber}°C`;
      if (task.scene === "match") {
        const thermometer = task.thermometers?.find((item) => item.id === task.correctId);
        return thermometer ? `The thermometer showing ${thermometer.value}°C` : null;
      }
      if (task.scene === "order" && task.orderedLabels?.length) return task.orderedLabels.join(", ");
      return null;
    case "area":
      switch (task.scene) {
        // With the unit the card's answer box shows ("28 m²"), so it reads like the child's own answer.
        case "arrayArea": case "countSquares": case "spotMistake": case "chooseArea": case "compositeTotal": return withUnit(task.correctNumber, task.areaUnit ?? "square units");
        case "calcDims": return withUnit(task.answerValue, task.areaUnit ?? "square units");
        case "whichPart": {
          const part = task.partOptions?.find((option) => option.id === task.correctPartId);
          return part ? AREA_FILL_WORDS[part.fillType] : null;
        }
        case "splitWorks": {
          const split = task.splitWorksOptions?.find((option) => option.id === task.correctSplitId);
          return split ? areaSplitWords(split) : null;
        }
        case "compareArea": {
          const { a, b } = task.compareShapes ?? {};
          if (!a || !b) return null;
          // The same measure the card marks with: the squares covered, or the fence round it.
          const size = task.compareMode === "perimeter" ? areaShapePerimeter : cellCount;
          const winner = size(a) >= size(b) ? a : b;
          // A name ("Garden B") stands alone; an object ("notepad") reads "The notepad".
          return /^[A-Z]/.test(winner.label) ? winner.label : `The ${winner.label}`;
        }
        case "sameDiff": {
          const { a, b } = task.compareShapes ?? {};
          return a && b ? (cellCount(a) === cellCount(b) ? "Same area" : "Different area") : null;
        }
        case "orderArea": return task.orderShapes?.length ? [...task.orderShapes].sort((x, y) => cellCount(x) - cellCount(y)).map((shape) => shape.label).join(", ") : null;
        default: return null;
      }
    case "timeQuest":
      switch (task.scene) {
        case "convertBuild": return task.answerUnitWord ? withUnit(task.answerNumber, task.answerUnitWord) : null;
        case "howLong": return typeof task.durationMin === "number" ? fmtDur(task.durationMin) : null;
        case "finishTime": case "timeline": return typeof task.answerMin === "number" ? fmtTime(task.answerMin) : null;
        case "order": {
          const labels = task.orderedIds?.map((id) => task.events?.find((event) => event.id === id)?.label);
          return labels?.length && labels.every(Boolean) ? labels.join(", ") : null;
        }
        default: return null;
      }
    case "precisionMeasure":
      return task.scene === "compareMixed" && task.pair && task.correctSide ? task.pair[task.correctSide].label : null;
    case "metricConvert":
      if (task.scene === "labRead") return withUnit(task.answerValue, task.toUnit);
      if (task.scene === "compare" && task.pairA && task.pairB) {
        const measure = measureOf(task.pairA.unit);
        const base = measure === "length" ? "mm" : measure === "mass" ? "g" : "mL";
        const bigger = convert(measure, task.pairA.value, task.pairA.unit, base) >= convert(measure, task.pairB.value, task.pairB.unit, base) ? task.pairA : task.pairB;
        return `${fmt(bigger.value)} ${bigger.unit}`;
      }
      return null;
    case "timetable": {
      const row = task.rows?.find((item) => item.id === task.answerRowId);
      return row ? timetableRowWords(row) : null;
    }
    case "investigation": return task.parts?.length ? task.parts.map((part) => part.answer).join(", then ") : null;
    case "balanceScale": {
      // "Fix the scale": the action that balances it.
      if (task.fixActions?.length) return task.fixActions.find((action) => action.id === task.correctFixId)?.label ?? null;
      // "Will it balance?": the button the child should have pressed.
      if (task.judge) return task.leftItems.reduce((sum, item) => sum + item.weight, 0) === task.rightItems.reduce((sum, item) => sum + item.weight, 0) ? "Balanced" : "Not Balanced";
      // "Match the object": the shelf item as heavy as what is already on the other pan.
      if (task.supply?.mode === "shelf" && task.supply.items.length && !task.scales?.length) {
        const fixed = (task.target === "right" ? task.leftItems : task.rightItems).reduce((sum, item) => sum + item.weight, 0);
        return task.supply.items.find((item) => item.weight === fixed)?.label ?? null;
      }
      const balanced = task.scales?.find((scale) => scale.id === task.correctScaleId) ?? task.scales?.find((scale) => {
        const weight = (side: typeof scale.left) => side.reduce((sum, item) => sum + item.weight, 0);
        return weight(scale.left) === weight(scale.right);
      });
      const names = (side: { label: string }[]) => side.map((item) => item.label.toLowerCase()).join(" and ");
      return balanced ? `The scale with ${names(balanced.left)} on one side and ${names(balanced.right)} on the other` : null;
    }
    default:
      return null;
  }
}

/**
 * A perimeter question's answer in words: the total with its unit ("34 cm"), or, for "Did Professor Gauge
 * find the perimeter correctly?", the choice that is right.
 */
function perimeterAnswer(task: Extract<PracticeTask, { kind: "perimeterCalc" }>): string | null {
  const total = task.perimeter ?? task.sideLabels.reduce((sum, side) => sum + side, 0);
  if (task.scene === "spotMissed") return task.answerValue === total ? "Yes — that's right" : "No — a side was missed";
  const value = task.correctNumber ?? task.answerValue ?? (task.scene === "intro" ? undefined : total);
  return value === undefined ? null : `${value} ${task.answerUnit ?? task.unit}`;
}

const STATISTICA_DISPLAY_NAMES = { line: "Line graph", column: "Column graph", table: "Table" } as const;

/**
 * A Statistica choice card's right answer (ST5-13): the label of its correct choice, or for the display
 * studio the display (and, when designing, the title and reason), as the card reports a choice.
 */
function statisticaChoiceAnswer(task: PracticeTask): string | null {
  if (!task.kind.startsWith("statistica")) return null;
  if (task.kind === "statisticaDisplayStudio") {
    const label = (options: typeof task.titleOptions, id?: string) => options?.find((option) => option.id === id)?.label;
    const design = task.mode === "design" ? [label(task.titleOptions, task.correctTitleId), label(task.reasonOptions, task.correctReasonId)] : [];
    return [STATISTICA_DISPLAY_NAMES[task.correctDisplay], ...design].filter(Boolean).join(" · ");
  }
  const { options, correctOptionIds } = task as { options?: Labelled[]; correctOptionIds?: string[] };
  if (!Array.isArray(options) || !correctOptionIds?.length) return null;
  const labels = correctOptionIds.map((id) => options.find((option) => option.id === id)?.label).filter((label): label is string => typeof label === "string");
  return labels.length === correctOptionIds.length ? labels.join(" and ") : null;
}

export const GENERIC_WRONG_EXPLANATION = "Look at the clue in the question, then try again.";

export function getPracticeTaskWrongExplanation(task: PracticeTask): string {
  if ("feedback" in task && task.feedback && typeof task.feedback === "object" && "wrong" in task.feedback) {
    const wrong = task.feedback.wrong;
    if (typeof wrong === "string" && wrong.trim()) return wrong;
  }
  switch (task.kind) {
    case "chanceScalePortal":
      return "Read the chance, then slide the marker to that exact spot on the scale.";
    case "chanceFormMatch":
      return "Two cards name the same chance as the fraction — its decimal and its percentage.";
    case "chanceProbabilityForge":
      return "Add or remove parts until the winning share matches the target chance.";
    case "chanceSimulationLab":
      return "Expected count = chance × number of trials, rounded to a whole number.";
    case "chanceModelDebugger":
      return "A fair model gives every outcome its correct share — check each machine's parts.";
    case "chanceMasterTrial":
      return "Turn the fraction into a percentage, then multiply the chance by the trials for the expected wins.";
    case "chanceDiceRace":
      return "Group the outcomes so each player's rules cover the same total chance.";
    case "chancePredictCount":
      return "Expected wins = the target's chance × the number of spins.";
    case "chanceAutoTally":
      return "Read the tally you built — the answer is whatever the results actually show.";
    case "chanceSpinTally":
      if (task.followUpKey) return "Count that outcome in your own tally, then write it over the total number of trials.";
      break;
    case "chanceDependentDraw":
      return "Putting the counter back keeps the chances the same; keeping it changes what is left in the bag.";
    default:
      break;
  }
  return GENERIC_WRONG_EXPLANATION;
}

/** What a quiz saves on the device when a child misses a hands-on item: exactly what the card reported. */
export type RecordedReviewAnswer = {
  studentAnswer: string | null;
  correctAnswer: string | null;
};

export function recordReviewAnswer(studentAnswer?: string | number | null, correctAnswer?: string | null): RecordedReviewAnswer {
  return {
    studentAnswer: studentAnswer == null || studentAnswer === "" ? null : String(studentAnswer),
    correctAnswer: correctAnswer == null || correctAnswer === "" ? null : correctAnswer,
  };
}

type Labelled = { id?: unknown; label?: unknown; name?: unknown; shape?: unknown };

/** The id → words table for a task: its options, items, categories and tools. */
function taskLabels(task: PracticeTask | undefined): Map<string, string> {
  const labels = new Map<string, string>();
  if (!task) return labels;
  for (const key of ["options", "objects", "items", "categories", "rows", "landmarks", "tools", "choices"]) {
    const list = (task as Record<string, unknown>)[key];
    if (!Array.isArray(list)) continue;
    for (const entry of list as Labelled[]) {
      // A shape option with no label is named by its shape: "Triangle".
      const words = typeof entry?.label === "string" ? entry.label : typeof entry?.name === "string" ? entry.name
        : typeof entry?.shape === "string" ? entry.shape.charAt(0).toUpperCase() + entry.shape.slice(1) : null;
      if (entry && (typeof entry.id === "string" || typeof entry.id === "number") && words) labels.set(String(entry.id), words);
    }
  }
  return labels;
}

// Markers a card uses for "done" or "wrong": they say nothing about the answer itself.
const STATUS_WORDS = new Set(["completed", "correct", "incorrect", "null", "undefined", "nan"]);
const YES_NO: Record<string, string> = { true: "Yes", false: "No", yes: "Yes", no: "No" };
// Field names a card uses for the answer inside a saved response object, with the unit each one carries.
const ANSWER_FIELDS: [string, string][] = [["chosen", ""], ["answer", ""], ["value", ""], ["degrees", "°"], ["minutes", " minutes"]];
// An id rather than words: "c0_0", "n20", "opt-2", "length_compare", "quiz-close-101".
const RAW_CODE = /^(?:[a-z]{1,4}\d+(?:[_-]\d+)*|[a-z]+(?:_[a-z0-9]+)+|[a-z]+(?:-[a-z]+)*-\d+)$/i;

/**
 * A review answer in words, or null when the value is only a code. Option ids become their labels,
 * true/false become Yes/No, a saved response object gives its answer, and status markers
 * ("completed", "incorrect") and raw ids are dropped, so a child never sees a code.
 */
export function reviewAnswerText(value: unknown, task?: PracticeTask): string | null {
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  if (text.startsWith("{") || text.startsWith("[")) {
    try {
      return reviewObjectText(JSON.parse(text), task);
    } catch {
      return null;
    }
  }
  const labels = taskLabels(task);
  if (text.includes(" | ")) return joinReviewParts(text.split(" | "), task);
  const label = labels.get(text) ?? protractorAnswerWords(task).get(text);
  if (label) return label;
  // Already one of the task's own labels ("False" on a True/False card): shown as written, not as Yes/No.
  if ([...labels.values()].includes(text)) return text;
  const lower = text.toLowerCase();
  if (STATUS_WORDS.has(lower)) return null;
  if (Object.hasOwn(YES_NO, lower)) return YES_NO[lower]!;
  if (/^[^\s,]+(?:,[^\s,]+)+$/.test(text)) {
    const parts = text.split(",");
    if (parts.some((part) => labels.has(part))) return joinReviewParts(parts, task);
    const counts = categoryCounts(parts, task);
    if (counts) return counts;
  }
  return RAW_CODE.test(text) ? null : text;
}

/** A graph or tally built as bare counts ("2,5,2") reads with its categories: "Apple: 2, Banana: 5, Pear: 2". */
function categoryCounts(parts: string[], task?: PracticeTask): string | null {
  const categories = task ? (task as { categories?: unknown }).categories : undefined;
  if (!Array.isArray(categories) || categories.length !== parts.length || !parts.every((part) => /^\d+$/.test(part))) return null;
  const names = (categories as Labelled[]).map((category) => (typeof category?.label === "string" ? category.label : null));
  return names.every((name): name is string => name != null) ? names.map((name, index) => `${name}: ${parts[index]}`).join(", ") : null;
}

function joinReviewParts(parts: string[], task?: PracticeTask): string | null {
  const words = parts.map((part) => reviewAnswerText(part, task));
  return words.every((word): word is string => word != null) ? words.join(", ") : null;
}

function reviewObjectText(value: unknown, task?: PracticeTask): string | null {
  if (Array.isArray(value)) {
    const words = value.map((item) => reviewAnswerText(typeof item === "object" ? JSON.stringify(item) : item, task));
    return words.length && words.every((word): word is string => word != null) ? words.join(", ") : null;
  }
  if (!value || typeof value !== "object") return reviewAnswerText(value, task);
  const record = value as Record<string, unknown>;
  for (const [field, unit] of ANSWER_FIELDS) {
    const words = reviewAnswerText(record[field], task);
    if (words) return unit && /^-?\d+(\.\d+)?$/.test(words) ? `${words}${unit}` : words;
  }
  return null;
}

export type PracticeTaskReview = { studentAnswer: string | null; correctAnswer: string | null; explanation: string };

/**
 * "Your answer", "Correct answer" and the reason for a missed hands-on quiz item, in words, the
 * same way the lesson wrong-answer sheet shows them. The card's own report comes first; the
 * task's answer and its feedback fill any gap.
 */
export function practiceTaskReview(task: PracticeTask, recorded?: RecordedReviewAnswer | null): PracticeTaskReview {
  let taskAnswer: string | null = null;
  try {
    taskAnswer = getPracticeTaskCorrectAnswer(task, recorded?.studentAnswer);
  } catch {
    taskAnswer = null;
  }
  return {
    studentAnswer: reviewAnswerText(recorded?.studentAnswer, task),
    correctAnswer: reviewAnswerText(recorded?.correctAnswer, task) ?? reviewAnswerText(taskAnswer, task),
    explanation: getPracticeTaskWrongExplanation(task),
  };
}

/**
 * The data a Statistica card asks about, in words (its listed entries, its survey, or its counts), for a
 * review heading, so cards that ask the same question of different data read differently (ST5-22).
 */
export function reviewQuestionContext(task: PracticeTask): string | null {
  if (task.kind === "statisticaClassify") {
    const isData = (text: string) => /[,→]/.test(text);
    if (isData(task.variable)) return `${task.examples}: ${task.variable}`;
    if (isData(task.examples)) return `${task.variable}: ${task.examples}`;
    return task.variable;
  }
  if (task.kind === "statisticaDisplayStudio") return task.question;
  if ((task.kind === "statisticaGraph" || task.kind === "statisticaInference" || task.kind === "statisticaShape") && task.categories?.length) {
    const counts = (categories: typeof task.categories) => categories.map((category) => `${category.label}: ${category.count}`).join(", ");
    // Two groups side by side ("which group …?"): both groups' data, each with its name (ST4-21).
    if (task.kind === "statisticaShape" && task.categoriesB?.length) return `${task.setLabelA ?? "Set A"}: ${counts(task.categories)}. ${task.setLabelB ?? "Set B"}: ${counts(task.categoriesB)}`;
    return counts(task.categories);
  }
  return null;
}
