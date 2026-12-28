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
export function card(file, exportName, task, level) {
  const marks = { correct: 0, wrong: [] };
  const ui = activityHarness(file, { task, onCorrect: () => { marks.correct++; }, onWrong: (given) => { marks.wrong.push(given ?? '') } }, exportName, { context: atLevel(level) });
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
  const type = (...values) => find((props) => typeof props.onSubmit === 'function' && 'ready' in props).props.onSubmit(values);
  const ready = () => find((props) => typeof props.onSubmit === 'function' && 'ready' in props)?.props.ready;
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

