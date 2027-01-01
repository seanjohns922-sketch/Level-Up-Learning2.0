// Levels 4-6 hands-on marking cases, run by scripts/activity-marking-test.mjs. Each new interaction is
// driven through the production card's own handlers: the hands-on step done and the right answer, a
// wrong answer, and Check pressed before the step is done (which must mark nothing). Where a choice
// became a typed box or a drag, the typed or dragged answer is marked exactly as tapping the same
// choice was in the old card (the card at a level without the upgrade).
import assert from 'node:assert/strict';
import { activityHarness } from './activity-harness.mjs';

/** The lesson level comes from context; only LessonLevelContext defaults to null. */
const atLevel = (level) => (c) => (c.defaultValue === null ? level : c.defaultValue);

/** Renders a card at a level and records what it marks. */
export function card(file, exportName, task, level, extraProps = {}) {
  const marks = { correct: 0, wrong: [] };
  const ui = activityHarness(file, { task, ...extraProps, onCorrect: () => { marks.correct++; }, onWrong: (given) => { marks.wrong.push(given ?? '') } }, exportName, { context: atLevel(level) });
  /** The first element (same-file components followed, as the harness does) whose props pass the test. */
  const find = (test) => {
    let found;
    const walk = (node) => {
      if (found || !node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(walk);
      if (test(node.props ?? {}, node)) { found = node; return; }
      if (typeof node.type === 'function') return walk(node.type(node.props));
      walk(node.props?.children);
    };
    walk(ui.render());
    return found;
  };
  /** Types into the typed answer box (SlimTypedAnswer takes onSubmit(string[])). */
  // MeasureTypedNumber and MeasureTypedMixed are other files (stubs here), so their own marking is run
  // through a second harness: the typed text reaches the same code a child's does.
  const measured = () => find((props, node) => node.type === 'MeasureTypedNumber' || node.type === 'MeasureTypedMixed');
  const type = (...values) => {
    const box = find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
    if (box) return box.props.onSubmit(values);
    const node = measured();
    const inner = activityHarness('components/measurelands/MeasureTypedNumber.tsx', node.props, node.type);
    inner.nodes('SlimTypedAnswer')[0].props.onSubmit(values);
  };
  const ready = () => find((props) => typeof props.onSubmit === 'function' && 'ready' in props)?.props.ready ?? measured()?.props.ready;
  /** The marks so far, as a plain result. */
  const result = () => ({ correct: marks.correct, wrong: marks.wrong.length });
  return { ui, find, type, ready, marks, result };
}

/** Taps the old card's choice button whose text is `label`, at a level without the upgrade. */
export function tapResult(file, exportName, task, label, level = null) {
  const c = card(file, exportName, task, level);
  const timers = []; globalThis.window = { setTimeout: (callback) => timers.push(callback) };
  c.ui.click(label);
  delete globalThis.window;
  return c.result();
}

const RULER = 'components/measurelands/MeasurelandsRulerCard.tsx';
const MASS = 'components/measurelands/MeasurelandsMassScaleCard.tsx';
const CAP = 'components/measurelands/MeasurelandsCapacityCard.tsx';
const TIME = 'components/measurelands/MeasurelandsTimeQuestCard.tsx';
const T24 = 'components/measurelands/MeasurelandsTime24Card.tsx';
const METRIC = 'components/measurelands/MeasurelandsMetricConvertCard.tsx';
const ANGLE = 'components/measurelands/MeasurelandsAngleCard.tsx';
const NONE = { correct: 0, wrong: 0 };
const RIGHT = { correct: 1, wrong: 0 };
const WRONG = { correct: 0, wrong: 1 };

export function measurelandsCases() {
  let checks = 0;

  // 1. Rulers: line the ruler up, then type the length. Typed marks as tapping the same choice did.
  {
    const task = { kind: 'rulerMeasure', scene: 'measure', precision: true, prompt: 'How long are the scissors?', rulerCm: 17, object: { label: 'scissors', icon: '✂️', lengthCm: 14.5 }, options: [15.5, 14.5, 13.5], correctAnswer: 14.5 };
    const early = card(RULER, 'MeasurelandsRulerCard', task, 4);
    assert.equal(early.ready(), false, 'the length box is shut until the ruler is lined up');
    early.type('14.5');
    assert.deepEqual(early.result(), NONE, 'Check before lining up marks nothing');
    for (const option of task.options) {
      const typed = card(RULER, 'MeasurelandsRulerCard', task, 4);
      typed.find((props) => typeof props.onSettle === 'function').props.onSettle(true);
      typed.type(String(option));
      assert.deepEqual(typed.result(), tapResult(RULER, 'MeasurelandsRulerCard', task, `${option} cm`), `typed ${option} marks as tapping ${option} cm`);
      checks++;
    }
    for (const [text, expected] of [['14.5 cm', RIGHT], ['14.5cm', RIGHT], ['145', WRONG], ['14.5 mm', WRONG]]) {
      const typed = card(RULER, 'MeasurelandsRulerCard', task, 4);
      typed.find((props) => typeof props.onSettle === 'function').props.onSettle(true);
      typed.type(text);
      assert.deepEqual(typed.result(), expected, `ruler: ${text}`);
      checks++;
    }
    assert.equal(card(RULER, 'MeasurelandsRulerCard', task, 5).ready(), undefined, 'Level 5 keeps its card');
    checks += 2;
  }

  // 6. Scales and jugs: put it on the scale (or pour it in), then type the reading.
  {
    const task = { kind: 'massScale', scene: 'read', precision: true, scaleType: 'dial', prompt: 'How much does the onion weigh?', object: { label: 'onion', emoji: '🧅', mass: 250, unit: 'g' }, options: ['200 g', '300 g', '250 g'], correctOption: '250 g' };
    const early = card(MASS, 'MeasurelandsMassScaleCard', task, 4);
    assert.equal(early.ready(), false);
    early.type('250');
    assert.deepEqual(early.result(), NONE, 'Check before weighing marks nothing');
    for (const option of task.options) {
      const typed = card(MASS, 'MeasurelandsMassScaleCard', task, 4);
      typed.find((props) => typeof props.onPlace === 'function').props.onPlace('scale-pan');
      typed.type(option);
      assert.deepEqual(typed.result(), tapResult(MASS, 'MeasurelandsMassScaleCard', task, option), `typed ${option} marks as tapping it`);
      checks++;
    }
    for (const [text, expected] of [['250', RIGHT], ['250 grams', RIGHT], ['250 kg', WRONG], ['0.25', WRONG]]) {
      const typed = card(MASS, 'MeasurelandsMassScaleCard', task, 4);
      typed.find((props) => typeof props.onPlace === 'function').props.onPlace(null);
      typed.type(text);
      assert.deepEqual(typed.result(), expected, `scale: ${text}`);
      checks++;
    }
    const jug = { kind: 'capacity', scene: 'readJug', precision: true, prompt: 'How much water is in the jug?', jug: { value: 2.5, unit: 'L', max: 3, majorStep: 1 }, numberOptions: [3, 2, 2.5], correctNumber: 2.5, readUnit: 'L' };
    const dry = card(CAP, 'MeasurelandsCapacityCard', jug, 4);
    dry.type('2.5');
    assert.deepEqual(dry.result(), NONE, 'Check before pouring marks nothing');
    for (const option of jug.numberOptions) {
      const typed = card(CAP, 'MeasurelandsCapacityCard', jug, 4);
      typed.find((props) => typeof props.onPlace === 'function').props.onPlace('jug');
      typed.type(String(option));
      assert.deepEqual(typed.result(), tapResult(CAP, 'MeasurelandsCapacityCard', jug, `${option} L`), `typed ${option} L marks as tapping it`);
      checks++;
    }
    checks += 2;
  }

  // 11. Elapsed time: turn the minute hand on, then type. The box is shut until the time has passed.
  {
    const finish = { kind: 'timeQuest', scene: 'finishTime', prompt: 'Swimming starts at 9:40 am and lasts 45 minutes. When does it finish?', startMin: 580, durationMin: 45, answerMin: 625 };
    const early = card(TIME, 'MeasurelandsTimeQuestCard', finish, 4);
    early.type('10:25');
    assert.deepEqual(early.result(), NONE, 'Check before turning the hand marks nothing');
    const part = card(TIME, 'MeasurelandsTimeQuestCard', finish, 4);
    part.find((props) => typeof props.onChange === 'function' && 'startMin' in props).props.onChange(30);
    part.type('10:25');
    assert.deepEqual(part.result(), NONE, 'Check before the whole duration has passed marks nothing');
    for (const [text, expected] of [['10:25', RIGHT], ['1025', RIGHT], ['10:25 am', RIGHT], ['10:25 pm', WRONG], ['10:15', WRONG], ['9:40', WRONG]]) {
      const typed = card(TIME, 'MeasurelandsTimeQuestCard', finish, 4);
      typed.find((props) => typeof props.onChange === 'function' && 'startMin' in props).props.onChange(45);
      typed.type(text);
      assert.deepEqual(typed.result(), expected, `finish time: ${text}`);
      checks++;
    }
    const howLong = { kind: 'timeQuest', scene: 'howLong', prompt: 'The bus left at 7:55 am and arrived at 9:25 am. How long was the trip?', startMin: 475, finishMin: 565, durationMin: 90 };
    const notYet = card(TIME, 'MeasurelandsTimeQuestCard', howLong, 4);
    notYet.type('1', '30');
    assert.deepEqual(notYet.result(), NONE);
    for (const [typedBoxes, expected] of [[['1', '30'], RIGHT], [['', '90'], RIGHT], [['1 h', '30 min'], RIGHT], [['1', '35'], WRONG], [['9', '25'], WRONG]]) {
      const typed = card(TIME, 'MeasurelandsTimeQuestCard', howLong, 4);
      typed.find((props) => typeof props.onChange === 'function' && 'startMin' in props).props.onChange(90);
      typed.type(...typedBoxes);
      assert.deepEqual(typed.result(), expected, `how long: ${typedBoxes}`);
      checks++;
    }
    checks += 3;
  }

  // Typed, not picked: time conversions (Level 4), 24-hour time (Levels 5-6), metric conversions (Level 6).
  {
    const convert = { kind: 'timeQuest', scene: 'convert', prompt: '120 minutes = ?', options: ['12 hours', '20 minutes', '2 hours'], correctOption: '2 hours' };
    for (const [text, tapped] of [['2', '2 hours'], ['12', '12 hours']]) {
      const typed = card(TIME, 'MeasurelandsTimeQuestCard', convert, 4);
      typed.type(text);
      assert.deepEqual(typed.result(), tapResult(TIME, 'MeasurelandsTimeQuestCard', convert, tapped), `typed ${text} hours marks as tapping ${tapped}`);
      checks++;
    }
    const mixed = { kind: 'timeQuest', scene: 'convert', prompt: '90 minutes = ?', options: ['1 hour 90 min', '9 hours', '1 hour 30 min'], correctOption: '1 hour 30 min' };
    for (const [boxes, expected] of [[['1', '30'], RIGHT], [['1', '90'], WRONG], [['90', '0'], WRONG]]) {
      const typed = card(TIME, 'MeasurelandsTimeQuestCard', mixed, 4);
      typed.type(...boxes);
      assert.deepEqual(typed.result(), expected, `1 hour 30 min: ${boxes}`);
      checks++;
    }
    const t24 = { kind: 'time24', scene: 'convert', minutes: 1185, direction: 'to24', showClock: true, prompt: 'What is 7:45 pm in 24-hour time?', options: ['07:45', '19:45', '20:45'], correctOption: '19:45' };
    for (const level of [5, 6]) {
      for (const [text, expected] of [['19:45', RIGHT], ['1945', RIGHT], ['19.45', RIGHT], ['07:45', WRONG], ['7:45', WRONG], ['20:45', WRONG]]) {
        const typed = card(T24, 'MeasurelandsTime24Card', t24, level);
        typed.type(text);
        assert.deepEqual(typed.result(), expected, `Level ${level} 24-hour: ${text}`);
        checks++;
      }
      for (const option of t24.options) {
        const typed = card(T24, 'MeasurelandsTime24Card', t24, level);
        typed.type(option);
        assert.deepEqual(typed.result(), tapResult(T24, 'MeasurelandsTime24Card', t24, option), `typed ${option} marks as tapping it`);
        checks++;
      }
    }
    const lab = { kind: 'metricConvert', scene: 'labRead', measure: 'mass', fromUnit: 'g', fromValue: 2400, scaleUnit: 'g', scaleMax: 3000, scaleStep: 100, toUnit: 'kg', answerValue: 2.4, options: [24, 2.4, 0.24], prompt: 'How much is this in kg?' };
    for (const [text, expected] of [['2.4', RIGHT], ['2.4 kg', RIGHT], ['2.4 g', WRONG], ['24', WRONG], ['2400', WRONG]]) {
      const typed = card(METRIC, 'MeasurelandsMetricConvertCard', lab, 6);
      typed.type(text);
      assert.deepEqual(typed.result(), expected, `metric: ${text}`);
      checks++;
    }
    const grams = { ...lab, fromUnit: 'kg', fromValue: 2.4, scaleUnit: 'kg', toUnit: 'g', answerValue: 2400, options: [240, 2400, 24000] };
    for (const [text, expected] of [['2400 g', RIGHT], ['2400', RIGHT], ['2,400', RIGHT], ['240', WRONG]]) {
      const typed = card(METRIC, 'MeasurelandsMetricConvertCard', grams, 6);
      typed.type(text);
      assert.deepEqual(typed.result(), expected, `metric grams: ${text}`);
      checks++;
    }
  }

  // 11b. Level 4 right angles: the paper-corner tester wakes the choices, which mark as before.
  {
    const task = { kind: 'angleQuest', scene: 'compareRight', prompt: 'Is this angle smaller than, equal to or larger than a right angle?', angle: { turn: 120, rot: 10, arm1: 100, arm2: 80 }, correctCompare: 'larger' };
    const early = card(ANGLE, 'MeasurelandsAngleCard', task, 4);
    const asleep = early.find((props, node) => node.type === 'button' && props.disabled === true);
    assert.ok(asleep, 'the answers are asleep until the corner is on the point');
    for (const label of ['Smaller', 'Right angle', 'Larger']) {
      const tested = card(ANGLE, 'MeasurelandsAngleCard', task, 4);
      tested.find((props) => typeof props.onPlace === 'function').props.onPlace('angle-vertex');
      const timers = []; globalThis.window = { setTimeout: (callback) => timers.push(callback) };
      tested.ui.click(label);
      delete globalThis.window;
      assert.deepEqual(tested.result(), tapResult(ANGLE, 'MeasurelandsAngleCard', task, label, 5), `Level 4 ${label} marks as before`);
      checks++;
    }
    checks++;
  }
  return checks;
}

const GRAPH = 'components/statistica/StatisticaGraphCard.tsx';
const PICTO = 'components/statistica/StatisticaPictographCard.tsx';
const INFER = 'components/statistica/StatisticaInferenceCard.tsx';
const LINE = 'components/statistica/StatisticaLineGraphCard.tsx';
const SORT = 'components/statistica/StatisticaSortCard.tsx';

/** A Statistica card's marks, with what it reported. */
function statCard(file, task, level) {
  const marks = { correct: [], wrong: [] };
  const ui = activityHarness(file, { task, onCorrect: (v) => marks.correct.push(v), onWrong: (v) => marks.wrong.push(v) }, 'default', { context: atLevel(level) });
  const find = (test) => {
    let found;
    const walk = (node) => {
      if (found || !node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(walk);
      if (test(node.props ?? {}, node)) { found = node; return; }
      if (typeof node.type === 'function') return walk(node.type(node.props));
      walk(node.props?.children);
    };
    walk(ui.render());
    return found;
  };
  return { ui, find, marks };
}
/** Presses a bin card (its handler stops the click reaching the bin under it). */
const chipPress = (c, label) => c.ui.nodes('button').find((b) => c.ui.text(b).trim() === label).props.onClick({ stopPropagation() {} });
/** Picks a choice and presses Check in the old card (a level without the upgrade). */
function picked(file, task, label, level = null) {
  const c = statCard(file, task, level);
  c.ui.click(label);
  c.ui.click('Check');
  return c.marks;
}
function typedIn(file, task, text, level) {
  const c = statCard(file, task, level);
  // Round 2 hands-on steps come first: the Level 5 line graph is plotted, the Level 6 range bracketed.
  const plot = c.find((props) => props.plot && typeof props.plot.onChange === 'function');
  if (plot) task.points.forEach((p, i) => c.find((props) => props.plot && typeof props.plot.onChange === 'function')?.props.plot.onChange(i, p.value));
  const bracket = c.find((props) => props.bracket && typeof props.bracket.onChange === 'function');
  if (bracket) {
    const stacks = bracket.props.stacks;
    bracket.props.bracket.onChange(stacks.findIndex((st) => st.count > 0), stacks.length - 1 - [...stacks].reverse().findIndex((st) => st.count > 0));
  }
  c.find((props) => typeof props.onSubmit === 'function' && 'ready' in props).props.onSubmit([text]);
  return c.marks;
}

export function statisticaCases() {
  let checks = 0;

  // 2. Level 4 column builds drag the bars on a scale with lines every 5; marking as the + and − buttons.
  {
    const task = { kind: 'statisticaGraph', mode: 'build', display: 'columns', buildStep: 5, prompt: 'Cupcakes sold at each stall. Build the column graph.', speakText: 'Build it.',
      categories: [{ id: 'c0', label: 'Stall 1', color: '#ec4899', count: 15 }, { id: 'c1', label: 'Stall 2', color: '#f59e0b', count: 25 }, { id: 'c2', label: 'Stall 3', color: '#3b82f6', count: 10 }] };
    const build = (level, values) => {
      const c = statCard(GRAPH, task, level);
      const plot = () => c.find((props) => props.categories === task.categories);
      if (level === null) values.forEach((value, i) => { for (let n = 0; n < value / 5; n++) plot().props.footer(task.categories[i], i).props.children[1].props.children[1].props.onClick(); });
      else {
        assert.ok(plot().props.dragBars, 'Level 4 drags the bars');
        assert.equal(plot().props.axisStep, 5, 'Level 4 scale has a line every 5');
        values.forEach((value, i) => plot().props.dragBars.onChange(i, value));
      }
      c.ui.click('Check');
      return c.marks;
    };
    // Level 4 reads each row "Stall 1: 15" in its wrong response, so compare the marks, then the wording.
    const outcome = ({ correct, wrong }) => ({ correct: correct.length, wrong: wrong.length });
    for (const values of [[15, 25, 10], [15, 20, 10], [0, 0, 0]]) {
      assert.deepEqual(outcome(build(4, values)), outcome(build(null, values)), `Level 4 drag ${values} marks as + and −`);
      checks++;
    }
    assert.deepEqual(build(4, [15, 20, 10]).wrong, ['Stall 1: 15, Stall 2: 20, Stall 3: 10'], 'Level 4 names each row with a colon');
    checks++;
  }

  // 5. Level 4 pictograph builds drag whole and half key symbols into rows; marking as the + and − buttons.
  {
    const task = { kind: 'statisticaPictograph', mode: 'build', keyUnits: 10, unitNoun: 'kites', symbolLabel: 'kite', prompt: 'Kites flown at each park. Build the pictograph.', speakText: 'Build it.',
      categories: [{ id: 'r0', label: 'River', color: '#ec4899', count: 60 }, { id: 'r1', label: 'Hill', color: '#3b82f6', count: 30 }] };
    const tapped = (symbols) => {
      const c = statCard(PICTO, task, null);
      symbols.forEach((n, i) => { for (let k = 0; k < n; k++) c.ui.nodes('button').find((b) => b.props['aria-label'] === `add a symbol to ${task.categories[i].label}`).props.onClick(); });
      c.ui.click('Check');
      return c.marks;
    };
    const dragged = (halvesPerRow) => {
      const c = statCard(PICTO, task, 4);
      halvesPerRow.forEach((halves, i) => {
        for (let k = 0; k < Math.floor(halves / 2); k++) c.find((props) => typeof props.onPlace === 'function' && /^Whole/.test(props.label)).props.onPlace(`picto-row-${task.categories[i].id}`);
        if (halves % 2) c.find((props) => typeof props.onPlace === 'function' && /^Half/.test(props.label)).props.onPlace(`picto-row-${task.categories[i].id}`);
      });
      c.ui.click('Check');
      return c.marks;
    };
    for (const symbols of [[6, 3], [6, 2], [0, 0]]) {
      // Level 4 names each row in its wrong response ("River: 6 symbols, Hill: 2 symbols"), so compare the marks, not the wording.
      const outcome = ({ correct, wrong }) => ({ correct: correct.length, wrong: wrong.length });
      assert.deepEqual(outcome(dragged(symbols.map((n) => n * 2))), outcome(tapped(symbols)), `dragging ${symbols} symbols marks as tapping +`);
      checks++;
    }
    assert.deepEqual(dragged([12, 5]), { correct: [], wrong: ['River: 6 symbols, Hill: 2 and a half symbols'] }, 'a half symbol where a whole is needed is wrong');
    // Tapping a symbol (or Enter) deals it to the chosen row.
    const c = statCard(PICTO, task, 4);
    for (let k = 0; k < 6; k++) c.find((props) => typeof props.onPlace === 'function' && /^Whole/.test(props.label)).props.onPlace(null);
    c.find((props, node) => node.type === 'button' && props['aria-label'] === 'Choose the Hill row').props.onClick();
    for (let k = 0; k < 3; k++) c.find((props) => typeof props.onPlace === 'function' && /^Whole/.test(props.label)).props.onPlace(null);
    c.ui.click('Check');
    assert.deepEqual(c.marks, { correct: ['[6,3]'], wrong: [] }, 'tapped symbols go to the chosen row');
    checks += 2;
  }

  // Typed, not picked: graph reads that work out a number. Typed marks as picking that number did.
  {
    const opts = [{ id: 'n25', label: '25' }, { id: 'n35', label: '35' }, { id: 'n15', label: '15' }];
    const cats = [{ id: 'c0', label: 'Mon', color: '#ec4899', count: 30 }, { id: 'c1', label: 'Tue', color: '#3b82f6', count: 25 }];
    const cases = [
      [GRAPH, 4, { kind: 'statisticaGraph', mode: 'read', display: 'columns', prompt: 'Books borrowed each day. How many books for Tue?', speakText: 'x', categories: cats, options: opts, correctOptionIds: ['n25'] }],
      [INFER, 4, { kind: 'statisticaInference', display: 'columns', prompt: 'How many more for Mon than Tue?', speakText: 'x', categories: cats, options: opts, correctOptionIds: ['n25'] }],
      [PICTO, 4, { kind: 'statisticaPictograph', mode: 'read', keyUnits: 5, unitNoun: 'apples', symbolLabel: 'apple', prompt: 'How many for Shop A?', speakText: 'x', categories: [{ id: 'r0', label: 'Shop A', color: '#ec4899', count: 25 }], options: opts, correctOptionIds: ['n25'] }],
      [LINE, 5, { kind: 'statisticaLineGraph', mode: 'read', prompt: 'Visitors: what was the reading at 12pm?', speakText: 'x', unit: 'visitors', yLabel: 'Visitors', color: '#ec4899', points: [{ label: '12pm', value: 25 }], options: opts, correctOptionIds: ['n25'] }],
      [INFER, 6, { kind: 'statisticaInference', display: 'columns', prompt: 'Laps run each day: what is the RANGE (highest − lowest)?', speakText: 'x', categories: cats, options: opts, correctOptionIds: ['n25'] }],
    ];
    for (const [file, level, task] of cases) {
      for (const option of opts) {
        assert.deepEqual(typedIn(file, task, option.label, level), picked(file, task, option.label), `${file} L${level}: typed ${option.label} marks as picking it`);
        checks++;
      }
      assert.deepEqual(typedIn(file, task, '25 students', level), { correct: ['n25'], wrong: [] }, 'a typed unit word is fine');
      assert.deepEqual(typedIn(file, task, '40', level), { correct: [], wrong: ['40'] }, 'a number no choice offered is wrong');
      assert.deepEqual(typedIn(file, task, '', level), { correct: [], wrong: [] }, 'Check with nothing typed marks nothing');
      checks += 3;
    }
    const mode = { ...cases[0][2], prompt: 'Books read each week: what is the MODE (most common value)?' };
    assert.equal(statCard(GRAPH, mode, 4).find((props) => typeof props.onSubmit === 'function' && 'label' in props), undefined, 'reading the mode stays a choice');
    checks++;
  }

  // 7. Level 5-6 sorts: slim hoops, and the ordinal order on a slim podium. Marking as the bins.
  {
    const sort = { kind: 'statisticaSort', prompt: 'Sort the surveys: nominal data or not nominal?', speakText: 'x',
      items: [{ id: 'a', label: 'Star rating', category: 'other' }, { id: 'b', label: 'Football team', category: 'nominal' }],
      categories: [{ id: 'nominal', label: 'Nominal data', color: '#6366f1' }, { id: 'other', label: 'Not nominal', color: '#fb923c' }] };
    const hoops = (level, placement) => {
      const c = statCard(SORT, sort, level);
      const h = c.find((props) => typeof props.onPlace === 'function' && 'hoops' in props);
      assert.equal(h.props.slim, true, `Level ${level} hoops are slim`);
      c.ui.click('Check');
      assert.deepEqual(c.marks, { correct: [], wrong: [] }, 'Check before every card is sorted marks nothing');
      Object.entries(placement).forEach(([item, hoop]) => c.find((props) => typeof props.onPlace === 'function' && 'hoops' in props).props.onPlace(item, hoop));
      c.ui.click('Check');
      return c.marks;
    };
    const bins = (placement) => {
      const c = statCard(SORT, sort, 4);
      Object.entries(placement).forEach(([item, bin]) => {
        chipPress(c, sort.items.find((it) => it.id === item).label);
        c.find((props, node) => props['aria-label'] === `Put in ${sort.categories.find((cat) => cat.id === bin).label}`).props.onClick();
      });
      c.ui.click('Check');
      return c.marks;
    };
    for (const level of [5, 6]) for (const placement of [{ a: 'other', b: 'nominal' }, { a: 'nominal', b: 'nominal' }]) {
      assert.deepEqual(hoops(level, placement), bins(placement), `Level ${level} hoops mark ${JSON.stringify(placement)} as the bins did`);
      checks++;
    }
    const order = { kind: 'statisticaSort', prompt: 'Put the spice level categories in order.', speakText: 'x',
      items: [{ id: 'o0', label: 'Mild', category: 'low' }, { id: 'o1', label: 'Medium', category: 'middle' }, { id: 'o2', label: 'Hot', category: 'high' }],
      categories: [{ id: 'low', label: 'Lowest', color: '#3b82f6' }, { id: 'middle', label: 'Middle', color: '#f59e0b' }, { id: 'high', label: 'Highest', color: '#ec4899' }] };
    const podium = (ids) => {
      const c = statCard(SORT, order, 5);
      c.ui.click('Check');
      assert.deepEqual(c.marks, { correct: [], wrong: [] }, 'Check before the podium is full marks nothing');
      ids.forEach((id) => c.find((props) => typeof props.onPick === 'function' && props.label === `Put ${order.items.find((it) => it.id === id).label} on the next step`).props.onPick());
      c.ui.click('Check');
      return c.marks;
    };
    const binsFor = (ids) => {
      const c = statCard(SORT, order, 4);
      ids.forEach((id, i) => { chipPress(c, order.items.find((it) => it.id === id).label); c.find((props) => props['aria-label'] === `Put in ${order.categories[i].label}`).props.onClick(); });
      c.ui.click('Check');
      return c.marks;
    };
    for (const ids of [['o0', 'o1', 'o2'], ['o2', 'o1', 'o0'], ['o1', 'o0', 'o2']]) {
      assert.deepEqual(podium(ids), binsFor(ids), `podium ${ids} marks as the bins did`);
      checks++;
    }
  }
  return checks;
}

const NUMBER46 = 'components/number/NumberLevel46Task.tsx';
const NUMBER_LINE = 'components/activities/NumberLineActivity.tsx';
/** The old multiple-choice card marks a tapped option right exactly when it is the answer (MultipleChoiceActivity choose()). */
const mcTap = (option, answer) => (option === answer ? { correct: 1, wrong: 0 } : { correct: 0, wrong: 1 });

function numberTask(plan, question) {
  const marks = { correct: [], wrong: [] };
  const ui = activityHarness(NUMBER46, { plan, question, onCorrect: (v) => marks.correct.push(v), onWrong: (v) => marks.wrong.push(v) });
  const find = (test) => {
    let found;
    const walk = (node) => {
      if (found || !node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(walk);
      if (test(node.props ?? {}, node)) { found = node; return; }
      if (typeof node.type === 'function') return walk(node.type(node.props));
      walk(node.props?.children);
    };
    walk(ui.render());
    return found;
  };
  const box = () => find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
  const result = () => ({ correct: marks.correct.length, wrong: marks.wrong.length });
  return { ui, find, box, marks, result };
}

export function numberCases() {
  let checks = 0;
  // 4. × and ÷ by 10, 100, 1000: slide the digits, then type. Typed marks as tapping the same choice did.
  {
    const question = { kind: 'multiple_choice', prompt: 'After multiplying by 100, 47 becomes which number?', options: ['4,700', '47,000', '147', '47'], answer: '4,700' };
    const plan = { kind: 'slide', start: '47', operation: '×', factor: 100, answer: '4,700', places: [3, 0] };
    const early = numberTask(plan, question);
    assert.equal(early.box().props.ready, false, 'the box is shut until the digits move');
    early.box().props.onSubmit(['4700']);
    assert.deepEqual(early.result(), NONE, 'Check before sliding marks nothing');
    for (const option of question.options) {
      const t = numberTask(plan, question);
      // Two columns left: once by keyboard, once by the × 10 button.
      t.find((props) => props.role === 'slider').props.onKeyDown({ key: 'ArrowLeft', preventDefault() {} });
      t.ui.click('← × 10');
      assert.equal(t.find((props) => props.role === 'slider').props['aria-valuenow'], 2);
      t.box().props.onSubmit([option]);
      assert.deepEqual(t.result(), mcTap(option, question.answer), `typed ${option} marks as tapping it`);
      checks++;
    }
    for (const [typed, expected] of [['4700', RIGHT], ['4 700', RIGHT], ['470', WRONG]]) {
      const t = numberTask(plan, question);
      t.ui.click('← × 10');
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `slide: ${typed}`);
      checks++;
    }
    const decimal = { kind: 'multiple_choice', prompt: '9 ÷ 100 = ?', options: ['0.9', '0.09', '0.009'], answer: '0.09' };
    const dplan = { kind: 'slide', start: '9', operation: '÷', factor: 100, answer: '0.09', places: [0, -2] };
    for (const option of decimal.options) {
      const t = numberTask(dplan, decimal);
      t.ui.click('÷ 10 →'); t.ui.click('÷ 10 →');
      t.box().props.onSubmit([option]);
      assert.deepEqual(t.result(), mcTap(option, decimal.answer), `typed ${option} marks as tapping it`);
      checks++;
    }
    const dt = numberTask(dplan, decimal);
    dt.ui.click('÷ 10 →');
    dt.box().props.onSubmit(['.09']);
    assert.deepEqual(dt.result(), RIGHT, 'a leading point is the same number');
    checks++;
  }
  // 9. A fraction of a quantity: split the bar into fifths, shade 3, then type.
  {
    const question = { kind: 'typed_response', prompt: '3/5 of 40 = ?', answer: '24', inputType: 'integer' };
    const plan = { kind: 'bar', whole: 40, numerator: 3, denominator: 5, answer: 24 };
    const early = numberTask(plan, question);
    early.box().props.onSubmit(['24']);
    assert.deepEqual(early.result(), NONE, 'Check before the bar shows 3/5 marks nothing');
    const build = (t, parts, shade) => {
      for (let i = 1; i < parts; i++) t.ui.click('More parts');
      for (let i = 0; i < shade; i++) t.find((props, node) => node.type === 'button' && props['aria-label'] === `Part ${i + 1} of ${parts}`).props.onClick();
    };
    const wrongBar = numberTask(plan, question);
    build(wrongBar, 4, 3);
    assert.equal(wrongBar.box().props.ready, false, 'quarters are not fifths');
    for (const [typed, expected] of [['24', RIGHT], ['8', WRONG], ['25', WRONG]]) {
      const t = numberTask(plan, question);
      build(t, 5, 3);
      assert.equal(t.box().props.ready, true);
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `fraction bar: ${typed}`);
      checks++;
    }
    checks += 2;
  }
  // Typed, not picked: fast multiplication. Typed marks as tapping the same choice did.
  {
    const question = { kind: 'multiple_choice', prompt: 'What is 700 × 6?', options: ['420', '4,200', '42,000', '1,300'], answer: '4,200' };
    for (const option of question.options) {
      const t = numberTask({ kind: 'typed', answer: '4,200' }, question);
      t.box().props.onSubmit([option]);
      assert.deepEqual(t.result(), mcTap(option, question.answer), `typed ${option} marks as tapping it`);
      checks++;
    }
    const t = numberTask({ kind: 'typed', answer: '4,200' }, question);
    t.box().props.onSubmit(['4200']);
    assert.deepEqual(t.result(), RIGHT, '4200 without the comma is right');
    checks++;
  }
  // 3. Every Levels 4-6 number line drags its flag: a drop marks exactly as a tap at the same spot.
  {
    const questionData = { kind: 'number_line', prompt: 'Place 0.37 on the number line.', helper: 'Markers show every 0.01.', expected: 0.37, min: 0, max: 1, step: 0.01, mode: 'placement', displayStyle: 'auto' };
    const line = (drag, place) => {
      let correct = 0, wrong = 0;
      const ui = activityHarness(NUMBER_LINE, { questionData, dragFlag: drag, onCorrect: () => correct++, onWrong: () => wrong++ });
      const visual = () => { let found; const walk = (n) => { if (found || !n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (n.props && 'keyStep' in n.props) { found = n; return; } if (typeof n.type === 'function') return walk(n.type(n.props)); walk(n.props?.children); }; walk(ui.render()); return found; };
      ui.click('Check answer');
      assert.deepEqual([correct, wrong], [0, 0], 'Check before the flag is placed marks nothing');
      if (place !== null) {
        // A value on the line, as a share of the line the card draws.
        const { min, max } = visual().props;
        place = (place - min) / (max - min);
        if (drag) visual().props.onDropAt(place);
        else visual().props.onClick({ clientX: place * 500, currentTarget: { getBoundingClientRect: () => ({ left: 0, width: 500 }) } });
      }
      ui.click('Check answer');
      return [correct, wrong];
    };
    for (const share of [0.37, 0.4, 0.05]) {
      assert.deepEqual(line(true, share), line(false, share), `a flag dropped on ${share} marks as a tap there`);
      checks++;
    }
    assert.deepEqual(line(true, 0.37), [1, 0], 'the flag on 0.37 is right');
    assert.deepEqual(line(true, 0.4), [0, 1], 'the flag on 0.4 is wrong');
    checks++;
  }
  // 4. Level 5 fraction lines past 1 label every whole number on a taller tick, in lessons and quizzes;
  // the fraction ticks stay blank. Without the flag (Level 4, or a 0-1 line) only 0 and the end are labelled.
  {
    const PLACE = 'components/activities/NumberLinePlace.tsx';
    const base = { kind: 'number_line_place', prompt: 'Place 1 1/4 on the number line.', mode: 'place_fraction', denominator: 4, partitionDenominator: 4, targetFraction: '1 1/4', answer: '1 1/4', maxWhole: 2, showPartitions: true, showSupportModel: false };
    const lineOf = (questionData, renderMode) => {
      const ui = activityHarness(PLACE, { questionData, renderMode, onCorrect() {}, onWrong() {} });
      const line = ui.nodes('div').find((node) => node.props['data-fraction-line']);
      const labels = [];
      const walk = (node) => { if (Array.isArray(node)) return node.forEach(walk); if (!node || typeof node !== 'object') return; if (node.type === 'span') labels.push(ui.text(node)); walk(node.props?.children); };
      walk(line.props.children);
      const wholeTicks = ui.nodes('div').filter((node) => node.props['data-whole-tick']).map((node) => node.props['data-whole-tick']);
      return { labels: labels.join(' '), wholeTicks: wholeTicks.join(' '), endRow: ui.nodes('div').some((node) => String(node.props.className ?? '').includes('justify-between')) };
    };
    for (const renderMode of ['lesson', 'quiz']) {
      assert.deepEqual(lineOf({ ...base, labelWholeNumbers: true }, renderMode), { labels: '0 1 2', wholeTicks: '0 1 2', endRow: false }, `a Level 5 0-2 line (${renderMode}) labels 0, 1 and 2 only`);
      assert.deepEqual(lineOf({ ...base, labelWholeNumbers: true, maxWhole: 3 }, renderMode), { labels: '0 1 2 3', wholeTicks: '0 1 2 3', endRow: false }, `a Level 5 0-3 line (${renderMode}) labels every whole number`);
      assert.deepEqual(lineOf({ ...base, labelWholeNumbers: true, maxWhole: 1, targetFraction: '3/4', answer: '3/4' }, renderMode), lineOf({ ...base, maxWhole: 1, targetFraction: '3/4', answer: '3/4' }, renderMode), `a 0-1 line (${renderMode}) is unchanged by the flag`);
      checks += 3;
    }
    // The "Jumped to" readout waits for Check: shown live, a child could tap about until it matched the target.
    {
      const ui = activityHarness(PLACE, { questionData: { ...base, labelWholeNumbers: true }, renderMode: 'lesson', onCorrect() {}, onWrong() {} });
      const line = () => ui.nodes('div').find((node) => node.props['data-fraction-line']);
      // Give the line a 400px box, then tap at 1 1/4 (250px along a 0-2 line).
      line().props.ref.current = { getBoundingClientRect: () => ({ left: 0, width: 400 }) };
      line().props.onClick({ clientX: 250 });
      ui.mount();
      const readout = () => ui.nodes('div').some((node) => ui.text(node).startsWith('Jumped to'));
      assert.equal(readout(), false, 'no "Jumped to" readout before Check');
      ui.click('Check position');
      assert.equal(readout(), true, 'the "Jumped to" readout shows after Check');
      checks += 2;
    }
    assert.deepEqual(lineOf(base, 'lesson'), { labels: '0 2', wholeTicks: '', endRow: false }, 'without the flag a 0-2 lesson line labels only its ends');
    assert.deepEqual(lineOf(base, 'quiz'), { labels: '', wholeTicks: '', endRow: true }, 'without the flag a quiz line keeps its ends row');
    checks += 2;
  }
  return checks;
}

const BALANCE = 'components/pattern-peaks/BalanceIt.tsx';
const FILL_BAR = 'components/level3/hands-on/FillBarModel.tsx';

export function patternCases() {
  let checks = 0;
  // 8. Level 4 balance: 50, 10, 5 and 1 tiles until the beam is level, then type the missing part.
  {
    const plan = { kind: 'balance', left: [40, 61], known: 57, answer: 44, tiles: [50, 10, 5, 1], maxTiles: 14 };
    const run = (tiles, typed) => {
      const marks = { correct: 0, wrong: 0 };
      const ui = activityHarness(BALANCE, { plan, onCorrect: () => marks.correct++, onWrong: () => marks.wrong++ });
      const find = (test) => { let found; const walk = (n) => { if (found || !n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (test(n.props ?? {})) { found = n; return; } if (typeof n.type === 'function') return walk(n.type(n.props)); walk(n.props?.children); walk(n.props?.actions); }; walk(ui.render()); return found; };
      for (const tile of tiles) find((props) => typeof props.onPlace === 'function' && props.label?.startsWith(`A ${tile} tile`)).props.onPlace('pan-right');
      const box = find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
      box.props.onSubmit(typed);
      return { ...marks, ready: box.props.ready };
    };
    assert.deepEqual(run([10, 10], 44), { correct: 0, wrong: 0, ready: false }, 'Check before the beam is level marks nothing');
    assert.deepEqual(run([10, 10, 10, 10, 1, 1, 1, 1], 44), { correct: 1, wrong: 0, ready: true }, 'level, 44 typed: right');
    assert.deepEqual(run([10, 10, 10, 10, 1, 1, 1, 1], 45), { correct: 0, wrong: 1, ready: true }, 'level, 45 typed: wrong');
    // The old typed card marked the same number the same way: the answer is the question's own.
    checks += 3;
  }
  // 8. The inverse on the bar model: both numbers into the bar, then the answer row opens on the question's answer.
  {
    const plan = { kind: 'bar', steps: [{ sign: '-', from: 83, change: 58, result: 25 }], response: { type: 'number', answer: 25 } };
    const ui = activityHarness(FILL_BAR, { plan, onCorrect() {}, onWrong() {} });
    const find = (test) => { let found; const walk = (n) => { if (found || !n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (test(n.props ?? {})) { found = n; return; } if (typeof n.type === 'function') return walk(n.type(n.props)); walk(n.props?.children); }; walk(ui.render()); return found; };
    assert.equal(find((props) => 'response' in props && 'ready' in props).props.ready, false, 'the answer is shut before the bar is filled');
    find((props) => typeof props.onPlace === 'function' && props.label?.startsWith('The number 83')).props.onPlace(null);
    find((props) => typeof props.onPlace === 'function' && props.label?.startsWith('The number 58')).props.onPlace(null);
    const row = find((props) => 'response' in props && 'ready' in props);
    assert.equal(row.props.ready, true);
    assert.deepEqual(row.props.response, { type: 'number', answer: 25 }, 'marked on the question\'s own answer');
    checks += 2;
  }
  return checks;
}

export function chanceCases() {
  let checks = 0;
  // 10. Tap the cells that make the sum, then type the count. Typed marks as tapping the same choice did.
  const plan = { mode: 'sum', target: 8, answer: 5 };
  const options = ['6', '5', '4', '7'];
  const run = (taps, typed, locked = false) => {
    const answers = [];
    const ui = activityHarness('components/chance-hollow/DiceTapGrid.tsx', { plan, locked, onAnswer: (t, ok) => answers.push(ok) });
    const find = (test) => { let found; const walk = (n) => { if (found || !n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (test(n.props ?? {})) { found = n; return; } if (typeof n.type === 'function') return walk(n.type(n.props)); walk(n.props?.children); }; walk(ui.render()); return found; };
    for (const [a, b] of taps) find((props) => props['aria-label']?.startsWith(`First die ${a}, second die ${b}`)).props.onClick();
    const box = find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
    box.props.onSubmit([typed]);
    return { answers, ready: box.props.ready };
  };
  assert.deepEqual(run([], '5'), { answers: [], ready: false }, 'Check before any cell is tapped marks nothing');
  const eight = [[2, 6], [3, 5], [4, 4], [5, 3], [6, 2]];
  for (const option of options) {
    assert.deepEqual(run(eight, option).answers, [option === '5'], `typed ${option} marks as tapping it`);
    checks++;
  }
  assert.deepEqual(run([[2, 6]], '5').answers, [true], 'the count is marked, as the choice was, however many cells were tapped');
  assert.deepEqual(run(eight, '5', true), { answers: [], ready: false }, 'a marked grid takes no more answers');
  return checks + 3;
}

const TRANSFORM = 'components/starpath/StarpathTransformCard.tsx';
const TESS = 'components/starpath/StarpathTessellationCard.tsx';

export function starpathCases() {
  let checks = 0;
  const harness = (file, task, level) => {
    const marks = { correct: [], wrong: [] };
    const ui = activityHarness(file, { task, onCorrect: (v) => marks.correct.push(v), onWrong: (v) => marks.wrong.push(v) }, 'default', { context: atLevel(level) });
    const find = (test) => { let found; const walk = (n) => { if (found || !n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(walk); if (test(n.props ?? {}, n)) { found = n; return; } if (typeof n.type === 'function') return walk(n.type(n.props)); walk(n.props?.children); }; walk(ui.render()); return found; };
    return { ui, find, marks };
  };
  // 12. Level 5: move a copy (slide by drag/keys, flip, turn, or tap a point). Marked as tapping that point was.
  const slide = { kind: 'starpathTransform', mode: 'translate', render: 'tap', target: 11, bounds: { x: 8, y: 8 }, shape: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }], markStart: { x: 1, y: 1 }, answer: { x: 3, y: 2 },
    prompt: 'Slide the shape 2 right, 1 up. Tap where the marked corner lands.', speakText: 'x' };
  const early = harness(TRANSFORM, slide, 5);
  early.ui.click('Check');
  assert.deepEqual(early.marks, { correct: [], wrong: [] }, 'Check before the copy moves marks nothing');
  for (const [x, y] of [[3, 2], [3, 1], [2, 2]]) {
    const moved = harness(TRANSFORM, slide, 5);
    const copy = () => moved.find((props) => props.role === 'slider');
    for (let i = 1; i < x; i++) copy().props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
    for (let i = 1; i < y; i++) copy().props.onKeyDown({ key: 'ArrowUp', preventDefault() {} });
    moved.ui.click('Check');
    const tapped = harness(TRANSFORM, slide, null);
    tapped.find((props) => props['aria-label'] === `Point ${x}, ${y}`).props.onClick();
    tapped.ui.click('Check');
    const outcome = (marks) => [marks.correct.length, marks.wrong.length];
    assert.deepEqual(outcome(moved.marks), outcome(tapped.marks), `copy moved to ${x},${y} marks as tapping it`);
    // SP5-10: a wrong copy is reported in words, corner by corner, and a wrong tap as one point.
    if (moved.marks.wrong.length) assert.match(moved.marks.wrong[0], /^\(\d+, \d+\)(, \(\d+, \d+\))+$/, 'a wrong copy is reported as its corners');
    if (tapped.marks.wrong.length) assert.equal(tapped.marks.wrong[0], `(${x}, ${y})`, 'a wrong tap is reported as its point');
    checks++;
  }
  const flip = { kind: 'starpathTransform', mode: 'reflect', render: 'tap', target: 1, bounds: { x: 8, y: 8 }, line: { axis: 'vertical', at: 3 }, shape: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }], markStart: { x: 1, y: 2 }, answer: { x: 5, y: 2 }, prompt: 'Reflect the shape across the mirror line. Tap where the marked corner lands.', speakText: 'x' };
  for (const [action, right] of [['Flip', true], ['Turn ¼', false]]) {
    const t = harness(TRANSFORM, flip, 5);
    t.ui.click(action);
    t.ui.click('Check');
    assert.deepEqual([t.marks.correct.length, t.marks.wrong.length], right ? [1, 0] : [0, 1], `reflect with ${action}`);
    checks++;
  }
  // A quarter turn anticlockwise is one press of "Turn ¼ back" (it was three of "Turn ¼"), and either way
  // round marks the same. Shift+T turns back from the keyboard.
  const anticlockwise = { kind: 'starpathTransform', mode: 'rotate', render: 'tap', target: 1, bounds: { x: 8, y: 8 }, centre: { x: 3, y: 3 }, rotation: 270, shape: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }], markStart: { x: 1, y: 2 }, answer: { x: 4, y: 1 }, prompt: 'Turn the shape a quarter turn anticlockwise about the centre. Tap where the marked corner lands.', speakText: 'x' };
  for (const [task, presses, right] of [[anticlockwise, ['Turn ¼ back'], true], [anticlockwise, ['Turn ¼', 'Turn ¼', 'Turn ¼'], true], [anticlockwise, ['Turn ¼'], false], [{ ...anticlockwise, rotation: 90, answer: { x: 2, y: 5 } }, ['Turn ¼ back'], false], [anticlockwise, ['Turn ¼', 'Turn ¼ back', 'Turn ¼ back'], true]]) {
    const t = harness(TRANSFORM, task, 5);
    for (const press of presses) t.ui.click(press);
    t.ui.click('Check');
    assert.deepEqual([t.marks.correct.length, t.marks.wrong.length], right ? [1, 0] : [0, 1], `rotate ${task.rotation} with ${presses.join(', ')}`);
    checks++;
  }
  // A half turn about a centre near the edge: a clockwise quarter turn would leave the grid, so the press
  // says so (naming the other button, as a half turn is the same both ways) instead of doing nothing.
  const halfAtEdge = { ...anticlockwise, centre: { x: 1, y: 4 }, rotation: 180, markStart: { x: 1, y: 1 }, answer: { x: 1, y: 7 }, prompt: 'Turn the shape a half turn about the centre. Tap where the marked corner lands.' };
  const stuck = harness(TRANSFORM, halfAtEdge, 5);
  const note = () => stuck.find((props) => 'data-off-grid-note' in props).props.children;
  assert.equal(note(), '', 'no off-grid note before a press');
  stuck.ui.click('Turn ¼');
  assert.match(note(), /off the grid\. A half turn is the same both ways round: try Turn ¼ back\./, 'a blocked turn tells the child why');
  stuck.ui.click('Turn ¼ back'); stuck.ui.click('Turn ¼ back');
  assert.equal(note(), '', 'the note clears once the copy turns');
  stuck.ui.click('Check');
  assert.equal(stuck.marks.correct.length, 1, 'a half turn made with Turn ¼ back twice is right');
  const quarterStuck = harness(TRANSFORM, { ...halfAtEdge, rotation: 270, answer: { x: 4, y: 4 } }, 5);
  quarterStuck.ui.click('Turn ¼');
  assert.equal(quarterStuck.find((props) => 'data-off-grid-note' in props).props.children, 'That turn would take the copy off the grid.', 'a quarter turn names no direction');
  checks += 2;
  const keyed = harness(TRANSFORM, anticlockwise, 5);
  keyed.find((props) => props.role === 'slider').props.onKeyDown({ key: 'T', shiftKey: true, preventDefault() {} });
  keyed.ui.click('Check');
  assert.equal(keyed.marks.correct.length, 1, 'Shift+T turns the copy a quarter turn back');
  checks++;
  // L5-12: a copy only slid so its marked corner sits on the answer still faces the wrong way.
  const slideOnly = harness(TRANSFORM, flip, 5);
  for (let i = 0; i < 4; i++) slideOnly.find((props) => props.role === 'slider').props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
  slideOnly.ui.click('Check');
  assert.deepEqual([slideOnly.marks.correct.length, slideOnly.marks.wrong.length], [0, 1], 'a reflect done as a slide onto the answer is wrong');
  checks++;
  const tri = { ...flip, shape: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 3 }], markStart: { x: 1, y: 1 }, answer: { x: 5, y: 1 }, expectedShape: [{ x: 5, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 3 }], prompt: 'Reflect the triangle across the mirror line. Tap all three vertices of its image.' };
  const flipped = harness(TRANSFORM, tri, 5);
  flipped.ui.click('Flip'); flipped.ui.click('Check');
  assert.equal(flipped.marks.correct.length, 1, 'the flipped triangle is on its image');
  const slid = harness(TRANSFORM, tri, 5);
  slid.find((props) => props.role === 'slider').props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
  slid.ui.click('Check');
  assert.equal(slid.marks.wrong.length, 1, 'a slid triangle is not its reflection');
  checks += 2;
  // SP5-22: Level 5 grid points and tappable net faces are reached and chosen by keyboard.
  const COORD = 'components/starpath/StarpathCoordinateCard.tsx';
  const NET = 'components/starpath/StarpathNetCard.tsx';
  const plot = { kind: 'starpathCoordinate', mode: 'plot', render: 'tap', target: 3, bounds: { x: 8, y: 8 }, answer: { x: 3, y: 2 }, prompt: 'Plot the point (3, 2).', speakText: 'x', feedback: { correct: 'c', wrong: 'w' } };
  for (const [x, y, key, right] of [[3, 2, 'Enter', true], [2, 3, ' ', false]]) {
    const t = harness(COORD, plot, 5);
    t.find((props) => props['aria-label'] === `Point ${x}, ${y}`).props.onKeyDown({ key, preventDefault() {} });
    t.ui.click('Check');
    assert.deepEqual(t.marks, right ? { correct: [JSON.stringify({ x, y })], wrong: [] } : { correct: [], wrong: [`(${x}, ${y})`] }, `keyboard ${JSON.stringify(key)} on point ${x}, ${y}`);
    checks++;
  }
  const cross = [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1], [3, 1]].map(([r, c]) => ({ r, c }));
  const track = { kind: 'starpathNet', mode: 'trackCell', render: 'single', netId: 'n', target: 1, cells: cross, coloured: true, fold: true, focusKeys: ['0:1'], answerCells: ['2:1'], prompt: 'Tap the face that ends up opposite the marked face.', speakText: 'x', feedback: { correct: 'c', wrong: 'w' } };
  for (const [face, right] of [['row 3, column 2', true], ['row 2, column 1', false]]) {
    const t = harness(NET, track, 5);
    t.find((props) => props['aria-label'] === `Face in ${face}`).props.onKeyDown({ key: 'Enter', preventDefault() {}, stopPropagation() {} });
    t.ui.click('Check');
    assert.deepEqual([t.marks.correct.length, t.marks.wrong.length], right ? [1, 0] : [0, 1], `keyboard Enter on the face in ${face}`);
    if (!right) assert.equal(t.marks.wrong[0], `the face in ${face}`, 'a wrong face is reported by its place');
    checks++;
  }
  // 12. Level 6 tessellation: the question waits for a patch of 7; the choice then marks as before.
  const tess = { kind: 'starpathTessellation', mode: 'explain', tileId: 'hexagon', target: 31, prompt: 'Why do these tiles fit together with no gaps?', speakText: 'x',
    options: [{ id: 'angles', label: 'The angles that meet at a corner add to 360 degrees' }, { id: 'colour', label: 'The tiles are different colours' }], correctOptionIds: ['angles'] };
  const asleep = harness(TESS, tess, 6);
  asleep.ui.click('The angles that meet at a corner add to 360 degrees');
  asleep.ui.click('Check');
  assert.deepEqual(asleep.marks, { correct: [], wrong: [] }, 'Check before the patch is built marks nothing');
  for (const option of tess.options) {
    const t = harness(TESS, tess, 6);
    for (let k = 0; k < 6; k++) t.find((props) => typeof props.onPlace === 'function').props.onPlace(null);
    t.ui.click(option.label); t.ui.click('Check');
    const old = harness(TESS, tess, null);
    old.ui.click(option.label); old.ui.click('Check');
    assert.deepEqual(t.marks, old.marks, `after the patch, ${option.id} marks as before`);
    checks++;
  }
  return checks + 1;
}

// ── Round 2: Measurelands ──
const TEMP = 'components/measurelands/MeasurelandsTemperatureCard.tsx';
const AREA = 'components/measurelands/MeasurelandsAreaCard.tsx';
const ANGLE_REASON = 'components/measurelands/MeasurelandsAngleReasonCard.tsx';
const SURVEYOR = 'components/measurelands/MeasurelandsSurveyorCard.tsx';
const PRECISION = 'components/measurelands/MeasurelandsPrecisionCard.tsx';
const PROTRACTOR = 'components/measurelands/MeasurelandsProtractorCard.tsx';
const TIMETABLE = 'components/measurelands/MeasurelandsTimetableCard.tsx';

export function measurelandsRound2Cases() {
  let checks = 0;
  // The typed number marks as tapping the same choice did in the old card (a level without the upgrade).
  const typedMarksAsTapped = (file, exportName, task, level, label, prepare) => {
    for (const option of task.options) {
      const typed = card(file, exportName, task, level);
      prepare?.(typed);
      typed.type(String(option));
      assert.deepEqual(typed.result(), tapResult(file, exportName, task, label(option)), `${exportName} L${level}: typed ${option} marks as tapping it`);
      checks++;
    }
  };
  // 6. Level 4 thermometer: take the reading, then type it.
  {
    const task = { kind: 'temperature', scene: 'read', display: 'analog', prompt: 'What temperature does the thermometer show?', value: 26, options: [26, 27, 29], correctNumber: 26 };
    const early = card(TEMP, 'MeasurelandsTemperatureCard', task, 4);
    early.type('26');
    assert.deepEqual(early.result(), NONE, 'Check before the reading is taken marks nothing');
    typedMarksAsTapped(TEMP, 'MeasurelandsTemperatureCard', task, 4, (n) => `${n}°C`, (c) => c.find((props) => typeof props.onPlace === 'function').props.onPlace('thermometer'));
    checks++;
  }
  // 2. Levels 5-6 drag the rectangle: cover the garden, then type the area.
  {
    const task = { kind: 'area', scene: 'arrayArea', prompt: 'How many square metres is the castle courtyard?', gridW: 6, gridH: 4, areaUnit: 'm²', options: [10, 24, 20], correctNumber: 24 };
    for (const level of [5, 6]) {
      const early = card(AREA, 'MeasurelandsAreaCard', task, level);
      early.find((props) => typeof props.onResize === 'function').props.onResize(5, 4);
      early.type('24');
      assert.deepEqual(early.result(), NONE, 'Check before the rectangle covers the garden marks nothing');
      typedMarksAsTapped(AREA, 'MeasurelandsAreaCard', task, level, (n) => `${n} m²`, (c) => c.find((props) => typeof props.onResize === 'function').props.onResize(6, 4));
    }
    checks += 2;
  }
  // 5. Level 6 turn the ray: set the known angles, then type the orange angle.
  {
    const diagram = { type: 'line', sectors: [{ deg: 70, label: '70°' }, { deg: 65, label: '?', unknown: true }, { deg: 45, label: '45°' }] };
    const find = { kind: 'angleReason', scene: 'find', prompt: 'Find the missing angle.', diagram, answerDeg: 65, total: 180 };
    const early = card(ANGLE_REASON, 'MeasurelandsAngleReasonCard', find, 6);
    early.find((props) => typeof props.onChange === 'function' && 'type' in props).props.onChange(110);
    early.type('65');
    assert.deepEqual(early.result(), NONE, 'Check before the ray is set marks nothing');
    for (const [text, expected] of [['65', RIGHT], ['65°', RIGHT], ['115', WRONG], ['70', WRONG]]) {
      const t = card(ANGLE_REASON, 'MeasurelandsAngleReasonCard', find, 6);
      t.find((props) => typeof props.onChange === 'function' && 'type' in props).props.onChange(115);
      t.type(text);
      assert.deepEqual(t.result(), expected, `turn the ray: ${text}`);
      checks++;
    }
    const which = { kind: 'angleReason', scene: 'which', prompt: 'Which is the missing angle?', diagram: { type: 'point', sectors: [{ deg: 120, label: '120°' }, { deg: 150, label: '150°' }, { deg: 90, label: '?', unknown: true }] }, options: [90, 110, 80], correctNumber: 90, total: 360 };
    typedMarksAsTapped(ANGLE_REASON, 'MeasurelandsAngleReasonCard', which, 6, (n) => `${n}°`, (c) => c.find((props) => typeof props.onChange === 'function' && 'type' in props).props.onChange(270));
    checks++;
  }
  // Typed, not picked: perimeters, areas, mixed readings, protractor readings, journey times.
  {
    const perimeter = { kind: 'perimeterCalc', scene: 'choose', prompt: 'What is the perimeter?', poly: [[0, 0], [4, 0], [4, 4], [0, 4]], sideLabels: [4, 4, 4, 4], perimeter: 16, unit: 'cm', options: [20, 12, 16], correctNumber: 16 };
    for (const level of [4, 5]) typedMarksAsTapped(SURVEYOR, 'MeasurelandsSurveyorCard', perimeter, level, (n) => `${n} cm`);
    const squares = { kind: 'area', scene: 'countSquares', prompt: 'What is the area?', cells: [[0, 0], [1, 0], [0, 1]], gridW: 2, gridH: 2, areaUnit: 'cm²', options: [3, 4, 2], correctNumber: 3 };
    typedMarksAsTapped(AREA, 'MeasurelandsAreaCard', squares, 4, (n) => `${n} cm²`);
    // LATER-012: typed into the real box, key by key. An area box keeps "²" (it once cut "17 1/2 cm²" to
    // "17 1/2 cm", the wrong unit), has room for "square cm", and takes an equal half ("12 2/4"); wrong values stay wrong.
    const partUnits = { kind: 'area', scene: 'countSquares', prompt: 'What is the area of the card?', badgeLabel: 'Part Units', cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2], [0, 3], [1, 3], [0, 4], [1, 4]], halfCells: [[2, 0], [2, 1], [2, 2], [2, 3], [2, 4]], gridW: 3, gridH: 5, areaUnit: 'cm²', options: [12.5, 13.5, 11.5, 15], correctNumber: 12.5 };
    const typedInBox = (task, text) => {
      const c = card(AREA, 'MeasurelandsAreaCard', task, 4);
      const measure = c.find((props, node) => node.type === 'MeasureTypedNumber');
      const slim = activityHarness('components/measurelands/MeasureTypedNumber.tsx', measure.props, 'MeasureTypedNumber').nodes('SlimTypedAnswer')[0];
      const box = activityHarness('components/drag/SlimTypedAnswer.tsx', slim.props, 'SlimTypedAnswer');
      assert.ok(text.length <= box.nodes('input')[0].props.maxLength, `the area box has room for "${text}"`);
      box.input(0, text);
      assert.equal(box.nodes('input')[0].props.value, text, `the area box keeps "${text}" as typed`);
      box.click('Check');
      return c.result();
    };
    for (const [text, expected] of [['12 1/2 cm²', RIGHT], ['12 1/2 cm2', RIGHT], ['12 1/2 square cm', RIGHT], ['12 1/2 sq cm', RIGHT], ['12.5 cm²', RIGHT], ['12 2/4', RIGHT], ['12 2/4 cm²', RIGHT], ['12 1/2', RIGHT],
      ['13 1/2 cm²', WRONG], ['12 1/3 cm²', WRONG], ['12 1/2 cm', WRONG], ['12 1/2 m²', WRONG], ['121/2', WRONG], ['25/2', WRONG]]) {
      assert.deepEqual(typedInBox(partUnits, text), expected, `Part Units typed in the box: ${text}`);
      checks++;
    }
    for (const [text, expected] of [['3 cm²', RIGHT], ['3 square cm', RIGHT], ['4 cm²', WRONG]]) {
      assert.deepEqual(typedInBox(squares, text), expected, `area typed in the box: ${text}`);
      checks++;
    }
    const mixed = { kind: 'precisionMeasure', scene: 'readMixed', attribute: 'length', valueSmall: 160, prompt: 'How long is it?', options: ['1 m', '1 m 50 cm', '1 m 60 cm'], correctOption: '1 m 60 cm' };
    for (const [boxes, expected] of [[['1', '60'], RIGHT], [['', '160'], RIGHT], [['1 m', '60 cm'], RIGHT], [['1.6', ''], RIGHT], [['1.60 m', ''], RIGHT], [['1', '50'], WRONG], [['1', ''], WRONG], [['1.5', ''], WRONG], [['1 kg', '60'], WRONG]]) {
      const t = card(PRECISION, 'MeasurelandsPrecisionCard', mixed, 5);
      t.type(...boxes);
      assert.deepEqual(t.result(), expected, `mixed reading: ${boxes}`);
      checks++;
    }
    // Floating point: 1.15 m is 114.99999999999999 cm unrounded; every 1.01-1.99 m typed in metres is right.
    for (let cm = 101; cm <= 199; cm++) {
      const reading = { ...mixed, valueSmall: cm, options: ['1 m', `1 m ${cm - 100} cm`, '2 m'], correctOption: `1 m ${cm - 100} cm` };
      const t = card(PRECISION, 'MeasurelandsPrecisionCard', reading, 5);
      t.type((cm / 100).toFixed(2), '');
      assert.deepEqual(t.result(), RIGHT, `mixed reading: ${(cm / 100).toFixed(2)} m for 1 m ${cm - 100} cm`);
      checks++;
    }
    const protractor = { kind: 'protractor', scene: 'read', angle: 70, baselineSide: 'right', guidance: 'full', prompt: 'What is the angle?', options: [70, 110, 40], correctOption: 70 };
    typedMarksAsTapped(PROTRACTOR, 'MeasurelandsProtractorCard', protractor, 5, (n) => `${n}°`);
    // ML5-17: two gardens are drawn with one tile size, so same-area gardens look the same tile for tile.
    const gardens = { kind: 'area', scene: 'compareArea', prompt: 'Which garden has the greater area?',
      compareShapes: { a: { label: 'Garden A', emoji: 'x', gridW: 4, gridH: 6, cells: Array.from({ length: 24 }, (_, i) => [i % 4, Math.floor(i / 4)]) },
        b: { label: 'Garden B', emoji: 'y', gridW: 3, gridH: 8, cells: Array.from({ length: 24 }, (_, i) => [i % 3, Math.floor(i / 3)]) } } };
    const drawn = card(AREA, 'MeasurelandsAreaCard', gardens, 5);
    const tiles = [];
    const collect = (node) => { if (!node || typeof node !== 'object') return; if (Array.isArray(node)) return node.forEach(collect); if (node.type?.name === 'Tiles') tiles.push(node.props); collect(node.props?.children); };
    collect(drawn.ui.render());
    const perTile = tiles.map((props) => props.size / (props.gridW * 44 + 2 * 14)); // U = 44, PAD = 14 in the card
    assert.equal(tiles.length, 2, 'both gardens are drawn');
    assert(Math.abs(perTile[0] - perTile[1]) < 0.02, `the two gardens use one tile size (${perTile.join(' vs ')})`);
    checks++;
    // ML5-12: Level 5 "measure once" finds the missing sides (here by keyboard), then types the perimeter with
    // no printed sum; Level 4 still confirms the printed total.
    const once = { kind: 'perimeterCalc', scene: 'measureOnce', prompt: 'Find the perimeter of the paddock.', poly: [[0, 0], [17, 0], [17, 16], [0, 16]], sideLabels: [17, 16, 17, 16], measuredSides: [0, 1], unit: 'm', perimeter: 66 };
    const finishSides = (t) => {
      for (const side of [2, 3]) {
        t.find((props) => props['aria-label'] === `Side ${side + 1}`).props.onKeyDown({ key: 'Enter', preventDefault() {} });
        t.ui.click(`${once.sideLabels[side]} m`);
      }
    };
    for (const [typed, expected] of [['66', RIGHT], ['33', WRONG], ['64', WRONG]]) {
      const t = card(SURVEYOR, 'MeasurelandsSurveyorCard', once, 5);
      finishSides(t);
      t.type(typed);
      assert.deepEqual(t.result(), expected, `Level 5 measure once: typed ${typed} for 66 m`);
      checks++;
    }
    const levelFour = card(SURVEYOR, 'MeasurelandsSurveyorCard', once, 4);
    finishSides(levelFour);
    levelFour.ui.click('Confirm — 66 m');
    assert.deepEqual(levelFour.result(), RIGHT, 'Level 4 measure once still confirms the printed total');
    checks++;
    // ML5-11: Level 5 rows are lit (by tap or keyboard), then counted and typed, with no "n of total" counter;
    // Level 6 keeps tap-every-row-then-confirm.
    const rows = { kind: 'area', scene: 'rows', prompt: 'How many rows are in this array?', gridW: 4, gridH: 3, correctNumber: 3 };
    for (const [typed, expected] of [['3', RIGHT], ['4', WRONG], ['12', WRONG]]) {
      const t = card(AREA, 'MeasurelandsAreaCard', rows, 5);
      t.find((props) => props['aria-label'] === 'Row 1').props.onKeyDown({ key: 'Enter', preventDefault() {} });
      t.type(typed);
      assert.deepEqual(t.result(), expected, `Level 5 rows: typed ${typed} for 3 rows`);
      checks++;
    }
    const levelSix = card(AREA, 'MeasurelandsAreaCard', rows, 6);
    for (const row of [1, 2, 3]) levelSix.find((props) => props['aria-label'] === `Row ${row}`).props.onClick();
    levelSix.ui.click('Confirm — 3 rows');
    assert.deepEqual(levelSix.result(), RIGHT, 'Level 6 rows: tap every row, then confirm');
    checks++;
    // L5-3: an angle is built by reading the protractor (no live reading, no snap, no target marker) and is
    // marked within 1° of the target, by the lesson's Build and the quiz's Record angle alike.
    const build = { kind: 'protractor', scene: 'construct', targetDeg: 63, context: { label: 'bridge', emoji: 'x' }, prompt: 'Build a 63° angle for the bridge.' };
    for (const record of [false, true]) {
      const early = card(PROTRACTOR, 'MeasurelandsProtractorCard', { ...build, record }, 5);
      early.ui.click(record ? 'Record angle' : 'Build');
      assert.deepEqual(early.result(), NONE, 'Build before the arm moves marks nothing');
      const arm = early.find((props, node) => node.type === 'MeasurelandsProtractor').props;
      assert(arm.showInteractiveReading === false && arm.targetDeg === undefined, 'the build shows no live reading and no target');
      for (const [deg, expected] of [[63, RIGHT], [64, RIGHT], [62, RIGHT], [65, WRONG], [61, WRONG], [117, WRONG]]) {
        const t = card(PROTRACTOR, 'MeasurelandsProtractorCard', { ...build, record }, 5);
        t.find((props, node) => node.type === 'MeasurelandsProtractor').props.onDeg(deg);
        t.ui.click(record ? 'Record angle' : 'Build');
        assert.deepEqual(t.result(), expected, `${record ? 'record' : 'build'} ${deg}° for 63°`);
        checks++;
      }
    }
    // The released tests' builds keep their exact marking.
    for (const [deg, expected] of [[63, RIGHT], [64, WRONG]]) {
      const t = card(PROTRACTOR, 'MeasurelandsProtractorCard', build, 5, { assessmentMode: true });
      t.find((props, node) => node.type === 'MeasurelandsProtractor').props.onDeg(deg);
      t.ui.click('Record angle');
      assert.deepEqual(t.result(), expected, `test build ${deg}° for 63° stays exact`);
      checks++;
    }
    // L5-4: the alien beam is marked within 15° (the one-star band); it is aimed here by keyboard (ML5-25).
    const alien = { kind: 'protractor', scene: 'alien', targetDeg: 60, prompt: 'Aim the beam at the target angle.', feedback: { correct: 'c', wrong: 'w' } };
    for (const [deg, expected] of [[60, RIGHT], [75, RIGHT], [45, RIGHT], [76, WRONG], [44, WRONG], [160, WRONG]]) {
      const t = card(PROTRACTOR, 'MeasurelandsProtractorCard', alien, 5);
      const turn = (key, shiftKey) => t.find((props) => props.role === 'slider').props.onKeyDown({ key, shiftKey, preventDefault() {} });
      let at = 90;
      while (at - deg >= 10) { turn('ArrowDown', true); at -= 10; }
      while (deg - at >= 10) { turn('ArrowUp', true); at += 10; }
      while (at > deg) { turn('ArrowRight', false); at -= 1; }
      while (at < deg) { turn('ArrowLeft', false); at += 1; }
      t.ui.click('Estimate! →');
      t.ui.click('Next →');
      assert.deepEqual(t.result(), expected, `alien beam at ${deg}° for 60°`);
      checks++;
    }
    // ML5-25: the protractor arm turns by keyboard: 1° per arrow, 10° with Shift, kept from 0° to 180°.
    const turned = [];
    const protractorUi = activityHarness('components/measurelands/MeasurelandsProtractor.tsx', { interactive: true, baselineSide: 'right', currentDeg: 5, onDeg: (d) => turned.push(d) }, 'MeasurelandsProtractor');
    const slider = protractorUi.render().props;
    assert.equal(slider.role, 'slider', 'the protractor arm is a keyboard slider');
    for (const [key, shiftKey] of [['ArrowUp', false], ['ArrowUp', true], ['ArrowDown', false], ['ArrowDown', true]]) slider.onKeyDown({ key, shiftKey, preventDefault() {} });
    assert.deepEqual(turned, [6, 15, 4, 0], 'arrows turn the arm 1° or 10° and stop at 0°');
    checks++;
    const journey = { kind: 'timetable', scene: 'mcq', prompt: 'How long is the journey?', rows: [{ id: 'a', label: 'Train A', departMin: 540, arriveMin: 615 }], options: ['1 h 30 min', '1 h 45 min', '1 h 15 min'], correctOption: '1 h 15 min' };
    for (const [boxes, expected] of [[['1', '15'], RIGHT], [['', '75'], RIGHT], [['1', '30'], WRONG], [['1', '45'], WRONG]]) {
      const t = card(TIMETABLE, 'MeasurelandsTimetableCard', journey, 6);
      t.type(...boxes);
      assert.deepEqual(t.result(), expected, `journey: ${boxes}`);
      checks++;
    }
  }
  return checks;
}

// ── Round 2: Statistica ──
const MEDIA = 'components/statistica/StatisticaMediaAnalysisCard.tsx';

export function statisticaRound2Cases() {
  let checks = 0;
  const box = (c) => c.find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
  // 12. Dot plot mode: tap a stack, then type the mode. Typed marks as picking that value did.
  {
    const opts = [{ id: 'v1', label: '1' }, { id: 'v2', label: '2' }, { id: 'v3', label: '3' }];
    const task = { kind: 'statisticaGraph', mode: 'read', display: 'columns', prompt: 'Books read each week: what is the MODE (most common value)?', speakText: 'x',
      categories: [{ id: 'v0', label: '0', count: 2, color: '#2f855a' }, { id: 'v1', label: '1', count: 6, color: '#2f855a' }, { id: 'v2', label: '2', count: 11, color: '#2f855a' }, { id: 'v3', label: '3', count: 4, color: '#2f855a' }],
      options: opts, correctOptionIds: ['v2'] };
    for (const level of [5, 6]) {
      const early = statCard(GRAPH, task, level);
      box(early).props.onSubmit(['2']);
      assert.deepEqual(early.marks, { correct: [], wrong: [] }, 'Check before a stack is tapped marks nothing');
      for (const option of opts) {
        const c = statCard(GRAPH, task, level);
        c.find((props) => typeof props.onStackTap === 'function').props.onStackTap(2);
        box(c).props.onSubmit([option.label]);
        assert.deepEqual(c.marks, picked(GRAPH, task, option.label), `L${level} dot plot: typed ${option.label} marks as picking it`);
        checks++;
      }
    }
  }
  // 12. Range bracket (Level 6): stretch lowest to highest, then type the range.
  {
    const opts = [{ id: 'n9', label: '9' }, { id: 'n12', label: '12' }, { id: 'n6', label: '6' }];
    const task = { kind: 'statisticaInference', display: 'columns', prompt: 'Goals scored each game: what is the RANGE (highest − lowest)?', speakText: 'x',
      categories: [{ id: 'c0', label: 'G1', count: 5, color: '#ec4899' }, { id: 'c1', label: 'G2', count: 9, color: '#ec4899' }, { id: 'c2', label: 'G3', count: 3, color: '#ec4899' }, { id: 'c3', label: 'G4', count: 12, color: '#ec4899' }, { id: 'c4', label: 'G5', count: 7, color: '#ec4899' }],
      options: opts, correctOptionIds: ['n9'] };
    const plotBracket = (c) => c.find((props) => props.bracket && typeof props.bracket.onChange === 'function').props.bracket;
    const early = statCard(INFER, task, 6);
    plotBracket(early).onChange(1, 9);
    box(early).props.onSubmit(['9']);
    assert.deepEqual(early.marks, { correct: [], wrong: [] }, 'Check before the bracket spans lowest to highest marks nothing');
    for (const option of opts) {
      const c = statCard(INFER, task, 6);
      // Values 3..12 sit at places 1..10 on the line, which starts one below the lowest.
      plotBracket(c).onChange(1, 10);
      box(c).props.onSubmit([option.label]);
      assert.deepEqual(c.marks, picked(INFER, task, option.label), `range bracket: typed ${option.label} marks as picking it`);
      checks++;
    }
  }
  // 7. Plot the line graph (Level 5), then answer as before.
  {
    const opts = [{ id: 'n30', label: '30' }, { id: 'n40', label: '40' }, { id: 'n35', label: '35' }];
    const task = { kind: 'statisticaLineGraph', mode: 'read', prompt: 'Visitors: what was the reading at 12pm?', speakText: 'x', unit: 'visitors', yLabel: 'Visitors', color: '#ec4899',
      points: [{ label: '10am', value: 20 }, { label: '11am', value: 25 }, { label: '12pm', value: 35 }], options: opts, correctOptionIds: ['n35'] };
    const early = statCard(LINE, task, 5);
    assert.equal(box(early), undefined, 'no answer box until the line is plotted');
    for (const option of opts) {
      const c = statCard(LINE, task, 5);
      task.points.forEach((p, i) => c.find((props) => props.plot && typeof props.plot.onChange === 'function').props.plot.onChange(i, p.value));
      box(c).props.onSubmit([option.label]);
      assert.deepEqual(c.marks, picked(LINE, task, option.label), `plotted line: typed ${option.label} marks as picking it`);
      checks++;
    }
    checks++;
  }
  // 1. The share on the hundredths grid (Level 6), then typed as a percentage.
  {
    const task = { kind: 'statisticaMediaAnalysis', mode: 'calculate', claim: 'Two thirds of students chose sport.', data: { title: 'Activity', labels: ['Sport', 'Music', 'Reading'], values: [21, 9, 5], unit: 'students' }, display: 'table',
      prompt: 'Calculate the share who chose Sport.', speakText: 'x', options: [{ id: 'double', label: '80%' }, { id: 'remainder', label: '40%' }, { id: 'largest', label: '21%' }, { id: 'correct', label: '60%' }], correctOptionIds: ['correct'] };
    const early = statCard(MEDIA, task, 6);
    box(early).props.onSubmit(['60%']);
    assert.deepEqual(early.marks, { correct: [], wrong: [] }, 'Check before shading marks nothing');
    for (const option of task.options) {
      const c = statCard(MEDIA, task, 6);
      c.find((props) => typeof props.onChange === 'function' && 'shaded' in props).props.onChange(60);
      box(c).props.onSubmit([option.label]);
      const old = statCard(MEDIA, task, null);
      old.ui.click(option.label); old.ui.click('Check evidence');
      assert.deepEqual(c.marks, old.marks, `share grid: typed ${option.label} marks as picking it`);
      checks++;
    }
    const bare = statCard(MEDIA, task, 6);
    bare.find((props) => typeof props.onChange === 'function' && 'shaded' in props).props.onChange(60);
    box(bare).props.onSubmit(['60']);
    assert.deepEqual(bare.marks, { correct: ['correct'], wrong: [] }, 'a bare 60 is 60%');
    checks++;
  }
  return checks;
}

const COMPARE = 'components/chance-hollow/ChanceCompareToolsCard.tsx';
const CHANCE_QUIZ = 'components/chance-hollow/ChanceQuizQuestionCard.tsx';
const CHANCE_TYPED = 'components/chance-hollow/ChanceTypedAnswer.tsx';

/** A choice button of a card whose label is drawn by MathFormattedText (a stub here), found by its text. */
function mathButton(c, label) {
  const holds = (node) => !!node && typeof node === 'object' && (Array.isArray(node) ? node.some(holds) : node.props?.text === label || holds(node.props?.children));
  return c.find((props, node) => node.type === 'button' && holds(props.children));
}

export function chanceRound2Cases() {
  let checks = 0;
  const R = '#e5484d', B = '#3b82f6';
  // 9. Level 4: both spinners go on the chance line, which is checked once for their order and side of
  // Even chance (AC9M4P01), never an exact place; the answers wake only after a right line.
  {
    const task = { kind: 'chanceCompare', prompt: 'Which spinner gives a better chance of landing on red?',
      tools: [{ label: 'Spinner A', visual: { type: 'spinner', wedges: [R, R, B, B] } }, { label: 'Spinner B', visual: { type: 'spinner', wedges: [R, B, B, B] } }],
      options: ['Spinner A', 'They are the same', 'Spinner B', 'Red is impossible'], answer: 'Spinner A' };
    const line = (c) => c.find((props) => typeof props.onPlace === 'function' && typeof props.settle === 'function').props;
    const checkLine = (c) => c.find((props) => 'data-chance-line-check' in props).props.onClick();
    const early = card(COMPARE, 'default', task, 4);
    early.ui.click('Spinner A');
    assert.deepEqual(early.result(), NONE, 'an answer before the spinners are on the line marks nothing');
    const unchecked = card(COMPARE, 'default', task, 4);
    line(unchecked).onPlace('0', 0.5); line(unchecked).onPlace('1', line(unchecked).settle(0.26));
    unchecked.ui.click('Spinner A');
    assert.deepEqual(unchecked.result(), NONE, 'a line not yet checked keeps the answers asleep');
    const off = card(COMPARE, 'default', task, 4);
    line(off).onPlace('0', 0.5); line(off).onPlace('1', 0.5);
    checkLine(off);
    assert.deepEqual(off.result(), { correct: 0, wrong: 1 }, 'a checked line with a spinner on the wrong side of Even chance marks the item wrong');
    off.ui.click('Spinner A');
    assert.deepEqual(off.result(), { correct: 0, wrong: 1 }, 'after a wrong line the answers stay shut');
    for (const option of task.options) {
      const c = card(COMPARE, 'default', task, 4);
      // Spinner B (1 of 4 red) is put nearer Impossible than its exact quarter: the order and side are what count.
      line(c).onPlace('0', 0.5); line(c).onPlace('1', line(c).settle(0.1));
      checkLine(c);
      c.ui.click(option);
      assert.deepEqual(c.result(), tapResult(COMPARE, 'default', task, option), `chance line: ${option} marks as before`);
      checks++;
    }
    checks += 4;
  }
  // 9. Level 6 quiz: the fraction is dragged onto the probability scale; Check marks the choice it sits on.
  {
    const task = { kind: 'chanceQuizQuestion', prompt: 'Where does 1/4 sit on a 0 to 1 probability scale?', speakText: 'x', options: ['0.25', '0.75', '0.14', '0.1'], answer: '0.25' };
    const line = (c) => c.find((props) => typeof props.onPlace === 'function' && typeof props.settle === 'function').props;
    const check = (c) => c.find((props) => 'data-chance-scale-check' in props).props;
    const early = card(CHANCE_QUIZ, 'default', task, 6);
    assert.equal(check(early).disabled, true, 'Check stays shut until the fraction is on the scale');
    check(early).onClick();
    assert.deepEqual(early.result(), NONE, 'Check before placing marks nothing');
    for (const option of task.options) {
      const c = card(CHANCE_QUIZ, 'default', task, 6);
      line(c).onPlace('card', line(c).settle(Number(option) + 0.01));
      check(c).onClick();
      const old = card(CHANCE_QUIZ, 'default', task, null);
      mathButton(old, option).props.onClick();
      assert.deepEqual(c.result(), old.result(), `probability scale: ${option} marks as tapping it`);
      checks++;
    }
    checks++;
  }
  // Counts and relative-frequency fractions typed: the typed answer is the matching choice.
  {
    const run = (kind, options, typed, locked = false) => {
      const answers = [];
      const ui = activityHarness(CHANCE_TYPED, { kind, options, locked, onAnswer: (r) => answers.push(r) });
      const box = ui.nodes('SlimTypedAnswer')[0];
      if (box.props.ready) box.props.onSubmit(typed);
      return answers;
    };
    const counts = ['1', '4', '6', '2'];
    for (const option of counts) { assert.deepEqual(run('count', counts, [option]), [option], `count: typed ${option} is that choice`); checks++; }
    assert.deepEqual(run('count', counts, ['02']), ['2']);
    assert.deepEqual(run('count', counts, ['3']), ['3'], 'a number that is no choice stays wrong');
    const fractions = ['13/20', '12/20', '12/8', '20/12'];
    for (const option of fractions) { assert.deepEqual(run('fraction', fractions, option.split('/')), [option], `fraction: typed ${option} is that choice`); checks++; }
    // A relative frequency is a value: 3/5 and 24/40 are the same answer as 12/20 (Level 5 Week 4 Lesson 2).
    for (const [typed, choice] of [[['3', '5'], '12/20'], [['24', '40'], '12/20'], [['3', '2'], '12/8'], [['3', '4'], '3/4'], [['3', '0'], '3/0']]) {
      assert.deepEqual(run('fraction', fractions, typed), [choice], `fraction: typed ${typed.join('/')} answers ${choice}`); checks++;
    }
    assert.deepEqual(run('count', counts, ['2'], true), [], 'a marked question takes no more answers');
    checks += 3;
  }
  return checks;
}

const ROUND2 = 'components/number/NumberRound2.tsx';
/** A Number round 2 scene, with what it marks. */
function scene(exportName, props) {
  const marks = { correct: [], wrong: [] };
  const ui = activityHarness(ROUND2, { ...props, onCorrect: (v) => marks.correct.push(v), onWrong: (v) => marks.wrong.push(v) }, exportName);
  const find = (test) => {
    let found;
    const walk = (node) => {
      if (found || !node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(walk);
      if (test(node.props ?? {}, node)) { found = node; return; }
      if (typeof node.type === 'function') return walk(node.type(node.props));
      walk(node.props?.children);
    };
    walk(ui.render());
    return found;
  };
  const box = () => find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
  const press = (attr) => find((props) => attr in props).props.onClick();
  const result = () => ({ correct: marks.correct.length, wrong: marks.wrong.length });
  return { ui, find, box, press, marks, result };
}
const tap = (option, answer) => (String(option) === String(answer) ? RIGHT : WRONG);
const key = (k, shiftKey = false) => ({ key: k, shiftKey, preventDefault() {} });

export function numberRound2Cases() {
  let checks = 0;
  // 1. Shade the hundredths grid to 6/10, then type the decimal. Typed marks as tapping that choice did.
  {
    const plan = { kind: 'grid', fraction: '6/10', hundredths: 60, answer: '0.6' };
    const early = scene('GridScene', { plan });
    assert.equal(early.box().props.ready, false);
    early.box().props.onSubmit(['0.6']);
    assert.deepEqual(early.result(), NONE, 'Check before shading marks nothing');
    const short = scene('GridScene', { plan });
    short.find((p) => typeof p.onChange === 'function' && 'shaded' in p).props.onChange(50);
    assert.equal(short.box().props.ready, false, 'the box stays shut until the grid shows the fraction');
    for (const option of ['0.3', '0.2', '0.6', '0.7', '.6', '0.60']) {
      const t = scene('GridScene', { plan });
      t.find((p) => typeof p.onChange === 'function' && 'shaded' in p).props.onChange(60);
      t.box().props.onSubmit([option]);
      assert.deepEqual(t.result(), typedNumberEq(option, '0.6') ? RIGHT : WRONG, `grid: ${option}`);
      checks++;
    }
    // Convert 4/5: the decimal and percentage, marked as the conversion card marks them.
    const convert = { kind: 'grid', fraction: '4/5', hundredths: 80, answer: '0.8,80%', convert: { decimalAnswer: '0.8', percentAnswer: '80%' } };
    for (const [typed, expected] of [[['0.8', '80'], RIGHT], [['0.8', '80%'], RIGHT], [['.8', '80'], RIGHT], [['0.80', '80'], RIGHT], [['.80', '80 %'], RIGHT], [['0.8', '8'], WRONG], [['0.08', '80'], WRONG], [['0.80', '0.8'], WRONG], [['', '80'], WRONG]]) {
      const t = scene('GridScene', { plan: convert });
      t.find((p) => typeof p.onChange === 'function' && 'shaded' in p).props.onChange(80);
      t.box().props.onSubmit(typed);
      assert.deepEqual(t.result(), expected, `convert: ${typed}`);
      checks++;
    }
  }
  // 3. Fraction wall: each choice is built on its strip, then picked; the pick marks as tapping it did.
  {
    const plan = { kind: 'wall', source: { numerator: 3, denominator: 4 }, options: ['6/8', '7/8', '12/16', '9/12'], answer: '7/8', odd: true, revealAfterPick: false };
    const early = scene('WallScene', { plan });
    assert.equal(early.find((p) => p['data-wall-pick'] === '7/8').props.disabled, true, 'a choice is shut until its strip is built');
    for (const option of plan.options) {
      const t = scene('WallScene', { plan });
      const [n] = option.split('/').map(Number);
      const strip = () => t.find((p) => p['data-wall-strip'] === option);
      for (let i = 0; i < n; i++) strip().props.children[1].props.onKeyDown(key('ArrowRight'));
      t.find((p) => p['data-wall-pick'] === option).props.onClick();
      assert.deepEqual(t.result(), tap(option, plan.answer), `wall: ${option}`);
      checks++;
    }
  }
  // L5-1: at Level 5 a built strip does not say whether it lines up until a fraction is picked; Level 4 still does.
  {
    const notes = (revealAfterPick, pick) => {
      const plan = { kind: 'wall', source: { numerator: 3, denominator: 4 }, options: ['6/8', '7/8'], answer: '6/8', odd: false, revealAfterPick };
      const t = scene('WallScene', { plan });
      for (let i = 0; i < 6; i++) t.find((p) => p['data-wall-strip'] === '6/8').props.children[1].props.onKeyDown(key('ArrowRight'));
      if (pick) t.find((p) => p['data-wall-pick'] === '6/8').props.onClick();
      return t.find((p, node) => node.type?.name === 'WallStrip' && p.label === '6/8').props.note;
    };
    assert.match(notes(true, false), /Built: compare it with 3\/4/, 'Level 5: no line-up shown before the pick');
    assert.match(notes(true, true), /Lines up with 3\/4/, 'Level 5: the line-up shows after the pick');
    assert.match(notes(false, false), /Lines up with 3\/4/, 'Level 4: the line-up shows once built');
    checks += 3;
  }
  // 4. Area model: split 45 and 23 into tens and ones, then type the total (or the asked box).
  {
    const plan = { kind: 'area', left: 23, top: 45, answer: '1,035', ask: null };
    const early = scene('AreaScene', { plan });
    early.box().props.onSubmit(['1035']);
    assert.deepEqual(early.result(), NONE, 'Check before splitting marks nothing');
    /** Arrow keys on a cut until it sits at `to` (the cuts start part-way along). */
    const cutTo = (t, axis, to) => {
      for (let i = 0; i < 100; i++) {
        const node = t.find((p) => p['data-area-cut'] === axis);
        const now = node.props['aria-valuenow'];
        if (now === to) return;
        node.props.onKeyDown(key(axis === 'x' ? (now > to ? 'ArrowLeft' : 'ArrowRight') : (now > to ? 'ArrowUp' : 'ArrowDown')));
      }
    };
    const split = (t) => { cutTo(t, 'x', 40); cutTo(t, 'y', 20); };
    const half = scene('AreaScene', { plan });
    cutTo(half, 'x', 40);
    assert.equal(half.box().props.ready, false, 'one side split is not enough');
    for (const [typed, expected] of [['1035', RIGHT], ['1,035', RIGHT], ['935', WRONG]]) {
      const t = scene('AreaScene', { plan }); split(t);
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `area: ${typed}`);
      checks++;
    }
    const box = scene('AreaScene', { plan: { kind: 'area', left: 12, top: 13, answer: '30', ask: { row: 0, col: 1 } } });
    cutTo(box, 'x', 10); cutTo(box, 'y', 10);
    assert.equal(box.box().props.label, '10 × 3 =');
    box.box().props.onSubmit(['30']);
    assert.deepEqual(box.result(), RIGHT, 'the asked box');
    checks++;
  }
  // 8. Real money: drag notes and coins for the change; Check marks the total as tapping that choice did.
  {
    const plan = { kind: 'money', mode: 'change', paid: 80, cents: false, answer: 8, options: ['8', '16', '25', '24'], left: false };
    const early = scene('MoneyScene', { plan, context: null });
    assert.equal(early.find((p) => 'data-money-check' in p).props.disabled, true, 'Check is shut until money is given');
    const give = (t, values) => values.forEach((v) => t.find((p) => p.label?.startsWith(`A ${v >= 1 ? `$${v}` : `${Math.round(v * 100)}c`} `)).props.onPlace(null));
    for (const [values, option] of [[[5, 2, 1], '8'], [[10, 5, 1], '16'], [[20, 5], '25'], [[20, 2, 2], '24'], [[5, 2], '7']]) {
      const t = scene('MoneyScene', { plan, context: null });
      give(t, values);
      t.press('data-money-check');
      assert.deepEqual(t.result(), tap(option, '8'), `change ${values.join('+')}`);
      assert.equal([...t.marks.correct, ...t.marks.wrong][0], option, 'the response is the matching choice');
      checks++;
    }
    const none = scene('MoneyScene', { plan: { ...plan, answer: 0, options: ['0', '10', '6', '7'] }, context: null });
    none.press('data-money-none');
    assert.deepEqual(none.result(), RIGHT, 'no change when none is due');
    const cents = scene('MoneyScene', { plan: { kind: 'money', mode: 'pay', paid: 0, cents: true, answer: 9.6, options: ['9.50', '10.60', '9.70', '9.60'], left: false }, context: null });
    give(cents, [5, 2, 2, 0.5, 0.1]);
    cents.press('data-money-check');
    assert.deepEqual(cents.marks.correct, ['9.60'], 'cents add up exactly');
    checks += 2;
  }
  // 2. Prime test: arrange the tiles in rows before choosing; the choice marks as before.
  {
    const plan = { kind: 'tiles', n: 57 };
    const options = ['Neither', 'Prime', 'Composite'];
    const early = scene('TilesScene', { plan, options, answer: 'Composite' });
    early.ui.click('Composite');
    assert.deepEqual(early.result(), NONE, 'a choice before trying rows marks nothing');
    for (const option of options) {
      const t = scene('TilesScene', { plan, options, answer: 'Composite' });
      t.ui.click('More rows'); t.ui.click('More rows');
      assert.equal(t.find((p) => 'data-tile-words' in p).props.children, '3 rows of 19: a rectangle!');
      t.ui.click(option);
      assert.deepEqual(t.result(), tap(option, 'Composite'), `tiles: ${option}`);
      checks++;
    }
  }
  // 6. Thermometer below zero: move the liquid, then type; or move it to the end and choose what happened.
  {
    const plan = { kind: 'thermo', start: -2, min: -12, max: 12, startLabel: 'Current temperature', changeText: 'Rise 7°C', answer: '5', typed: true, target: null };
    const early = scene('ThermoScene', { plan, options: ['5', '9', '-9', '-5'] });
    early.box().props.onSubmit(['5']);
    assert.deepEqual(early.result(), NONE, 'Check before moving the thermometer marks nothing');
    for (const option of ['5', '9', '-9', '-5', '−5']) {
      const t = scene('ThermoScene', { plan, options: ['5', '9', '-9', '-5'] });
      t.find((p) => typeof p.onChange === 'function' && 'marker' in p).props.onChange(5);
      t.box().props.onSubmit([option]);
      assert.deepEqual(t.result(), tap(option, '5'), `thermometer: ${option}`);
      checks++;
    }
    const what = { kind: 'thermo', start: -9, min: -12, max: 12, startLabel: 'Start', changeText: 'Start −9°C · End −1°C', answer: 'It rose 8°C', typed: false, target: -1 };
    const opts = ['It dropped 10°C', 'It dropped 8°C', 'It rose 8°C', 'It rose 10°C'];
    const asleep = scene('ThermoScene', { plan: what, options: opts });
    asleep.find((p) => typeof p.onChange === 'function' && 'marker' in p).props.onChange(-3);
    asleep.ui.click('It rose 8°C');
    assert.deepEqual(asleep.result(), NONE, 'the choices wake only at the end temperature');
    for (const option of opts) {
      const t = scene('ThermoScene', { plan: what, options: opts });
      t.find((p) => typeof p.onChange === 'function' && 'marker' in p).props.onChange(-1);
      t.ui.click(option);
      assert.deepEqual(t.result(), tap(option, what.answer), `what happened: ${option}`);
      checks++;
    }
  }
  // 6. "What is the change?": the liquid goes from start to end, then the change is typed (− for a drop).
  {
    const plan = { kind: 'thermo', start: 2, min: -12, max: 12, startLabel: 'From', changeText: 'Start 2°C · End −6°C', answer: '-8', typed: true, target: -6, asks: 'change' };
    const half = scene('ThermoScene', { plan, options: [] });
    half.find((p) => typeof p.onChange === 'function' && 'marker' in p).props.onChange(-3);
    half.box().props.onSubmit(['-8']);
    assert.deepEqual(half.result(), NONE, 'the box opens only at the end temperature');
    for (const [typed, expected] of [['-8', RIGHT], ['−8', RIGHT], ['8', WRONG]]) {
      const t = scene('ThermoScene', { plan, options: [] });
      t.find((p) => typeof p.onChange === 'function' && 'marker' in p).props.onChange(-6);
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `change: ${typed}`);
      checks++;
    }
  }
  // 13. Move on the Cartesian plane: where the point lands is the choice.
  {
    const plan = { kind: 'plane', start: { x: 3, y: -2 }, bounds: { xMin: -5, xMax: 5, yMin: -5, yMax: 5 }, move: 'left 5 and up 3', options: ['(-2, 1)', '(8, 1)', '(-2, -5)'], answer: '(-2, 1)' };
    const early = scene('PlaneScene', { plan });
    assert.equal(early.find((p) => 'data-plane-check' in p).props.disabled, true, 'Check is shut until the point moves');
    for (const [to, expected] of [[{ x: -2, y: 1 }, RIGHT], [{ x: -2, y: -5 }, WRONG], [{ x: 1, y: 1 }, WRONG]]) {
      const t = scene('PlaneScene', { plan });
      t.find((p) => typeof p.onMove === 'function').props.onMove(to);
      t.press('data-plane-check');
      assert.deepEqual(t.result(), expected, `plane: (${to.x}, ${to.y})`);
      checks++;
    }
  }
  // 11 (typed list). Output 4 of a followed algorithm, typed: marks as tapping that output did.
  {
    const question = { kind: 'skip_count', mode: 'algorithm_follow', prompt: 'Count the starting number as output 1. What is output 4?', sequence: [11, 21, 31], answer: 41, options: [41, 71, 52, 46], step: 10, algorithmStart: 11,
      algorithmSteps: ['Record the starting number as output 1.', 'Add 10 to make the next output.', 'Repeat step 2 until you have 4 outputs.'], patternDescription: 'Each output is 10 more than the previous output.', patternOptions: ['Each output is 10 more than the previous output.', 'Each output doubles.'] };
    const run = (typed) => {
      const marks = { correct: 0, wrong: [] };
      const ui = activityHarness('components/activities/SkipCount.tsx', { questionData: question, typedOutput: true, onCorrect: () => marks.correct++, onWrong: (v) => marks.wrong.push(v) });
      ui.nodes('SlimTypedAnswer')[0].props.onSubmit([typed]);
      return { marks, ui };
    };
    const old = (option) => {
      const marks = { correct: 0, wrong: [] };
      const ui = activityHarness('components/activities/SkipCount.tsx', { questionData: question, onCorrect: () => marks.correct++, onWrong: (v) => marks.wrong.push(v) });
      ui.click(String(option));
      return { marks, ui };
    };
    for (const option of question.options) {
      const [t, o] = [run(String(option)), old(option)];
      assert.deepEqual(t.marks, o.marks, `algorithm: typed ${option} marks as tapping it`);
      assert.equal(t.ui.text(t.ui.render()).includes('Which statement describes the pattern?'), o.ui.text(o.ui.render()).includes('Which statement describes the pattern?'));
      checks++;
    }
    assert.deepEqual(run('abc').marks.wrong, ['abc']);
  }
  return checks;
}
/** Same value: "0.6", ".6" and "0.60". */
function typedNumberEq(a, b) { return Math.abs(Number(a) - Number(b)) < 1e-9; }

const PATTERN46 = 'components/pattern-peaks/PatternLevel46Task.tsx';
function patternScene(plan, question) {
  const marks = { correct: [], wrong: [] };
  const ui = activityHarness(PATTERN46, { plan, question, onCorrect: (v) => marks.correct.push(v), onWrong: (v) => marks.wrong.push(v) });
  const find = (test) => {
    let found;
    const walk = (node) => {
      if (found || !node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach(walk);
      if (test(node.props ?? {}, node)) { found = node; return; }
      if (typeof node.type === 'function') return walk(node.type(node.props));
      walk(node.props?.children);
    };
    walk(ui.render());
    return found;
  };
  const box = () => find((props) => typeof props.onSubmit === 'function' && 'ready' in props);
  const result = () => ({ correct: marks.correct.length, wrong: marks.wrong.length });
  return { ui, find, box, marks, result };
}

export function patternRound2Cases() {
  let checks = 0;
  // 4. Turn the array, then type (or choose). Marks as typing or tapping did.
  {
    const plan = { kind: 'turn', rows: 7, cols: 9, answer: '63', typed: true, options: [] };
    const early = patternScene(plan, { prompt: 'The grid shows 7 × 9 = 63. What is 9 × 7?' });
    early.box().props.onSubmit(['63']);
    assert.deepEqual(early.result(), NONE, 'Check before turning marks nothing');
    for (const [typed, expected] of [['63', RIGHT], ['16', WRONG]]) {
      const t = patternScene(plan, { prompt: 'x' });
      t.ui.click('↻ Turn it'); t.ui.flushTimers();
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `turn: ${typed}`);
      checks++;
    }
    const mc = { kind: 'turn', rows: 7, cols: 10, answer: '10 × 7 = 70', typed: false, options: ['10 × 7 = 70', '7 + 10 = 70', '7 × 11 = 70'] };
    const asleep = patternScene(mc, { prompt: 'x' });
    asleep.ui.click('10 × 7 = 70');
    assert.deepEqual(asleep.result(), NONE, 'the choices sleep until the array is turned');
    for (const option of mc.options) {
      const t = patternScene(mc, { prompt: 'x' });
      t.find((p) => p['aria-label']?.startsWith('An array')).props.onKeyDown({ key: 'Enter', preventDefault() {} }); t.ui.flushTimers();
      t.ui.click(option);
      assert.deepEqual(t.result(), tap(option, mc.answer), `turn choice: ${option}`);
      checks++;
    }
  }
  // 4. Split the array at the asked place (5 and 2), then type.
  {
    const plan = { kind: 'split', rows: 7, cols: 7, axis: 'rows', at: 5, answer: '49', typed: true, options: [] };
    const cut = (t, n) => { for (let i = 0; i < n; i++) t.find((p) => 'data-array-cut' in p).props.onKeyDown({ key: 'ArrowDown', preventDefault() {} }); };
    const wrongCut = patternScene(plan, { prompt: 'x' });
    cut(wrongCut, 3);
    wrongCut.box().props.onSubmit(['49']);
    assert.deepEqual(wrongCut.result(), NONE, 'a cut in the wrong place keeps the box shut');
    for (const [typed, expected] of [['49', RIGHT], ['45', WRONG]]) {
      const t = patternScene(plan, { prompt: 'x' });
      cut(t, 5);
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `split: ${typed}`);
      checks++;
    }
  }
  // 10. Build the next stage, then type how many tiles.
  {
    const plan = { kind: 'stage', stages: [4, 7, 10, 13], answer: '16', typed: true, options: [] };
    const early = patternScene(plan, { prompt: 'x' });
    early.box().props.onSubmit(['16']);
    assert.deepEqual(early.result(), NONE, 'Check before building marks nothing');
    for (const [typed, expected] of [['16', RIGHT], ['15', WRONG]]) {
      const t = patternScene(plan, { prompt: 'x' });
      t.ui.click('Copy Stage 4');
      for (let i = 0; i < 3; i++) t.find((p) => p.label?.startsWith('A tile')).props.onPlace(null);
      assert.equal(t.find((p) => 'data-stage-built' in p).props['data-stage-built'], 16);
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `stage: ${typed}`);
      checks++;
    }
  }
  // 11. Build the machine in the rule's order, then type the output.
  {
    const plan = { kind: 'machine', input: 8, steps: ['× 4', '+ 20'], answer: '52' };
    const backwards = patternScene(plan, { prompt: 'Run the machine.' });
    backwards.find((p) => p.label?.startsWith('The + 20')).props.onPlace(null);
    backwards.find((p) => p.label?.startsWith('The × 4')).props.onPlace(null);
    backwards.box().props.onSubmit(['52']);
    assert.deepEqual(backwards.result(), NONE, 'a machine in the wrong order takes no answer');
    for (const [typed, expected] of [['52', RIGHT], ['112', WRONG]]) {
      const t = patternScene(plan, { prompt: 'x' });
      t.find((p) => p.label?.startsWith('The × 4')).props.onPlace('machine-0');
      t.find((p) => p.label?.startsWith('The + 20')).props.onPlace('machine-1');
      t.box().props.onSubmit([typed]);
      assert.deepEqual(t.result(), expected, `machine: ${typed}`);
      checks++;
    }
  }
  // 14. Place the brackets; Check marks the placement as tapping that choice did.
  {
    const plan = { kind: 'brackets', numbers: ['11', '7', '5'], ops: ['+', '×'], answer: '(11 + 7) × 5', typed: false, options: ['(11 + 7) × 5', '(11 + 7 × 5)', '11 + (7 × 5)'] };
    const early = patternScene(plan, { prompt: 'x' });
    assert.equal(early.find((p) => 'data-brackets-check' in p).props.disabled, true, 'Check is shut until the brackets are placed');
    for (const [a, b, option] of [[0, 1, '(11 + 7) × 5'], [0, 2, '(11 + 7 × 5)'], [1, 2, '11 + (7 × 5)']]) {
      const t = patternScene(plan, { prompt: 'x' });
      t.ui.click(plan.numbers[a]); t.ui.click(plan.numbers[b]);
      t.find((p) => 'data-brackets-check' in p).props.onClick();
      assert.deepEqual(t.result(), tap(option, plan.answer), `brackets: ${option}`);
      checks++;
    }
    const largest = { kind: 'brackets', numbers: ['14', '6', '5'], ops: ['+', '×'], answer: '100', typed: true, options: [] };
    const t = patternScene(largest, { prompt: 'x' });
    t.ui.click('14'); t.ui.click('6');
    t.box().props.onSubmit(['100']);
    assert.deepEqual(t.result(), RIGHT, 'the largest value, typed');
    checks++;
  }
  return checks;
}

const GRID_REF = 'components/starpath/StarpathGridReferenceCard.tsx';
const COORD = 'components/starpath/StarpathCoordinateCard.tsx';
const CART = 'components/starpath/StarpathCartesianCard.tsx';

export function starpathRound2Cases() {
  let checks = 0;
  const typedBox = (c) => c.find((p) => typeof p.onAnswer === 'function' && 'kind' in p);
  // Typed, not picked: the typed reference or coordinates answer with the choice they name.
  {
    const options = [{ id: '3-4', label: 'E4' }, { id: '4-3', label: 'D5' }, { id: '2-2', label: 'C3' }, { id: '3-3', label: 'D4' }];
    const task = { kind: 'starpathGridReference', mode: 'cellToReference', prompt: 'What is the reference of the highlighted cell?', target: 1, cols: 5, rows: 5, columnLabels: ['A', 'B', 'C', 'D', 'E'], rowLabels: ['1', '2', '3', '4', '5'], landmarks: [], highlight: { r: 3, c: 3 }, options, correctOptionId: '3-3' };
    for (const [typed, expected] of [['D4', RIGHT], ['d4', RIGHT], ['E4', WRONG], ['Z9', WRONG]]) {
      const c = card(GRID_REF, 'StarpathGridReferenceCard', task, 4);
      const ui = activityHarness('components/starpath/StarpathTypedChoice.tsx', { ...typedBox(c).props, onAnswer: typedBox(c).props.onAnswer });
      ui.nodes('SlimTypedAnswer')[0].props.onSubmit([typed]);
      assert.deepEqual(c.result(), expected, `grid reference: ${typed}`);
      checks++;
    }
    const point = { kind: 'starpathCoordinate', mode: 'read', render: 'options', prompt: 'What are the coordinates of the marked point?', bounds: { x: 6, y: 6 }, points: [{ id: 'dot', x: 3, y: 1, kind: 'dot' }], options: [{ id: 'o0', label: '(4, 1)' }, { id: 'o1', label: '(1, 3)' }, { id: 'o2', label: '(3, 1)' }], correctOptionIds: ['o2'] };
    for (const [typed, expected] of [[['3', '1'], RIGHT], [['1', '3'], WRONG], [['4', '1'], WRONG]]) {
      const c = card(COORD, 'default', point, 5);
      const ui = activityHarness('components/starpath/StarpathTypedChoice.tsx', typedBox(c).props);
      ui.nodes('SlimTypedAnswer')[0].props.onSubmit(typed);
      assert.deepEqual(c.result(), expected, `coordinates: ${typed}`);
      checks++;
    }
    const signed = { kind: 'starpathCartesian', mode: 'read', render: 'options', prompt: 'What are the coordinates of the star?', range: 4, points: [{ id: 'star', x: -3, y: -2, kind: 'star' }], options: [{ id: 'o2', label: '(3, -2)' }, { id: 'o1', label: '(-2, -3)' }, { id: 'o0', label: '(-3, -2)' }], correctOptionIds: ['o0'] };
    for (const [typed, expected] of [[['-3', '-2'], RIGHT], [['−3', '−2'], RIGHT], [['3', '-2'], WRONG]]) {
      const c = card(CART, 'default', signed, 6);
      const ui = activityHarness('components/starpath/StarpathTypedChoice.tsx', typedBox(c).props);
      ui.nodes('SlimTypedAnswer')[0].props.onSubmit(typed);
      assert.deepEqual(c.result(), expected, `signed coordinates: ${typed}`);
      checks++;
    }
  }
  // 13. Drag the rover across the axis: where it lands is marked as tapping that point was.
  {
    const task = { kind: 'starpathCartesian', mode: 'crossAxis', render: 'tap', prompt: 'The rover is at (2, -1). It moves 4 left, crossing an axis. Plot where it lands.', range: 4, points: [{ id: 'rover', x: 2, y: -1, kind: 'rover' }], answer: { x: -2, y: -1 } };
    const early = card(CART, 'default', task, 6);
    early.ui.click('Check');
    assert.deepEqual(early.result(), NONE, 'Check before moving the rover marks nothing');
    for (const [presses, expected] of [[4, RIGHT], [3, WRONG]]) {
      const c = card(CART, 'default', task, 6);
      for (let i = 0; i < presses; i++) c.find((p) => p['aria-label']?.startsWith('The rover')).props.onKeyDown({ key: 'ArrowLeft', preventDefault() {} });
      c.ui.click('Check');
      assert.deepEqual(c.result(), expected, `rover: ${presses} left`);
      checks++;
    }
  }
  return checks;
}
