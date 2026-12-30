// Inputs for the drawn-scales regression test: every scale a component draws from lib/number-line-scale.ts
// and lib/measuring-scales.ts, over a spread of lines, instruments and targets. `drawnScales(impl)` runs
// each case through `impl` and returns plain JSON, so the output can be compared with the golden copy
// recorded from the components before their display logic moved into lib/.
const lines = [[0, 10, 1], [0, 20, 2], [0, 100, 10], [0, 100, 5], [20, 80, 1], [100, 1000, 50], [0, 1000, 100], [0, 10000, 500], [0, 10000, 100],
  [10000, 100000, 1000], [0, 100000, 5000], [0, 100000, 100], [0, 1000000, 10000], [0, 5, 1], [0, 1, 0.1], [2, 3, 0.1], [0, 1, 0.01], [0, 2, 0.01], [0, 1, 0.001], [3, 4, 0.001]];
const targets = (min, max, step) => [min, max, (min + max) / 2, min + step, Number((min + 0.37 * (max - min)).toFixed(3)), Number((min + 0.71 * (max - min)).toFixed(2)), Math.round(min + 0.43 * (max - min))];

export function drawnScales(impl) {
  const out = {};
  out.numberLine = [];
  for (const [min, max, step] of lines) for (const expected of targets(min, max, step)) for (const mode of ["placement", "estimate", "rounding"]) for (const displayStyle of ["auto", "full_range"]) {
    out.numberLine.push(impl.numberLineDisplay({ kind: "number_line", prompt: "", helper: `Markers show every ${step}.`, expected, min, max, step, mode, displayStyle }));
  }
  out.tap = [[0, 10], [0, 20], [0, 120], [30, 40], [5, 95], [0, 1000], [2480, 2520], [0, 100000], [10000, 100000], [0, 3000000], [-10, 10]].map(([min, max]) => impl.tapLineTicks(min, max));
  out.integer = [{ min: -6, max: 6, highlights: [-3, 0, 5] }, { min: -10, max: 10, markerValue: -6 }, { min: -12, max: 12, startValue: 4, movement: -11, hideEnd: true }, { min: -15, max: 5, start: 0, jump: -3 },
    { min: -20, max: 20, target: 30 }, { min: 6, max: -6, end: 2, highlightedValues: [9] }, {}, { min: -30, max: 30, highlights: [1] }].map((visual) => impl.integerLineLayout({ type: "integer_number_line", ...visual }));
  out.level8 = [{ min: 11, max: 14, step: 1 }, { min: 0, max: 0.04, step: 0.01 }, { min: -10, max: 10, step: 1 }, { min: 0, max: 100, step: 5, labelTicks: false }, { min: 0, max: 2, step: 0.25 }].map((v) => impl.level8LineTicks(v));
  out.inequality = [[-7, 2], [-7, 5], [-10, 10], [0, 4]].map(([min, max]) => impl.inequalityLineTicks({ min, max }));
  out.graph = [{ xMin: -7, xMax: 7, yMin: -8, yMax: 11 }, { xMin: 0, xMax: 6, yMin: 0, yMax: 18, yStep: 3 }, { xMin: -50, xMax: 50, yMin: -200, yMax: 400 }, { xMin: 0, xMax: 1, yMin: 0, yMax: 1 }].map((v) => impl.graphAxisTicks(v));
  out.fractionLine = [{}, { min: 0, max: 3 }, { maxValue: 2 }, { min: 1.5, max: 1.2 }, { min: -2, max: 2 }].map((v) => impl.fractionLine(v));
  out.fractionPlace = [{}, { targetFraction: "4/10", denominator: 10 }, { targetFraction: "1 2/3", partitionDenominator: 3, maxWhole: 2 }, { options: ["3/4"] }, { targetFraction: "2" }, { targetFraction: "7/4" }].map((q) => impl.fractionPlaceLine(q));
  out.quizLine = [[{}, 3], [{ labels: [30, 35, 40] }, 36], [{ labels: [30, 35, 40] }, 35]].map(([line, tick]) => impl.quizLineLabelled(line, tick));
  out.jug = [[1000, 250], [500, 100], [1000, 500, 250], [5, 1, 0.5], [2, 1], [1000, 250, impl.jugMinorStep("mL", true)], [4, 1, impl.jugMinorStep("L", true)], [1000, 200, impl.jugMinorStep("mL", false)]].map(([max, major, minor]) => impl.jugMarks(max, major, minor));
  out.thermometer = [[0, 50], [-10, 40], [-10, 10], [0, 30], [-20, 50]].map(([min, max]) => impl.thermometerMajors(min, max));
  out.scale = [];
  for (const unit of ["g", "kg"]) for (const mass of [3, 10, 12, 750]) for (const precision of [undefined, true]) {
    const config = impl.scaleConfig(unit, mass, precision);
    out.scale.push({ config, numbers: impl.dialNumbers(config.max, config.majorStep), display: [undefined, "dial", "digital"].map((display) => impl.resolvedDisplay(unit, precision, display)) });
  }
  out.lab = [[200, 10], [2000, 50], [250, 10], [1000, 100], [5000, 250], [10, 1]].map(([max, step]) => impl.labMarks(max, step));
  out.slider = [{}, { correctAnswer: 7, estimateMin: 5, estimateMax: 9, estimateStart: 7 }, { correctAnswer: 4, estimateStart: 2 }, { correctAnswer: 1 }, { correctAnswer: 10, estimateMin: 3, estimateMax: 8, estimateStart: 12, estimateTolerance: 2 }].map((task) => impl.estimateSlider(task));
  return JSON.parse(JSON.stringify(out));
}

/** The lib functions, shaped like the cases above. */
export function libImpl(numberLine, measuring) {
  return {
    ...numberLine,
    fractionLine: (visual) => { const { min, max } = numberLine.fractionLineRange(visual); return { min, max, wholeTicks: numberLine.wholeNumbersBetween(min, max) }; },
    jugMarks: measuring.jugMarks,
    jugMinorStep: measuring.jugMinorStep,
    thermometerMajors: measuring.thermometerLabels,
    scaleConfig: measuring.massScaleConfig,
    resolvedDisplay: measuring.massScaleDisplay,
    dialNumbers: measuring.dialLabels,
    labMarks: (max, step) => { const { major, minor, marks, snap } = measuring.labScale(max, step); return { major, minor, marks, snaps: [0, 3, 7, 13, 55, 99, max, max + 5].map(snap) }; },
    estimateSlider: measuring.estimateSlider,
  };
}
