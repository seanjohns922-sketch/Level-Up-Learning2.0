// A weekly quiz takes ONE answer per question. In the session quiz a child could press Check answer on a
// typed answer, edit it and check again, and the retry replaced the first result (Simplify 12/18: 4/6,
// then 2/3, was scored right; found 1 Jan 2027). This renders the real session quiz card in a DOM, answers
// wrong, tries to change it and check again, and asserts the first (wrong) answer is the one kept, that
// the card is locked, and that a lesson still lets the child try again.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import React from 'react';
import {JSDOM} from 'jsdom';

// react-dom decides at load whether the browser has input events; give it a DOM first, so typing in a
// box reaches onChange as it does in a browser (the harness then swaps in its own DOM).
const early = new JSDOM('<!doctype html>');
globalThis.window = early.window;
globalThis.document = early.window.document;
const {domHarness} = await import('./test-support/react-dom-harness.mjs');

// CSS modules resolve to stable class names (the DOM test does not need the styles).
const mocks = {};
function walk(dir) {
  for (const f of fs.readdirSync(dir, {withFileTypes: true})) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(p)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/from ['"]([^'"]+\.css)['"]/g)) {
      const prefix = 'css' + crypto.createHash('md5').update(m[1]).digest('hex').slice(0, 8) + '_';
      mocks[m[1]] = {__esModule: true, default: new Proxy({}, {get: (_, key) => prefix + String(key)})};
    }
  }
}
walk('components'); walk('lib');

const h = domHarness(mocks);
const win = h.document.defaultView;
const root = () => h.document.getElementById('root');
// The real read-aloud button (the harness stubs it out), so a locked card's speaker can be checked.
mocks['@/components/ReadAloudBtn'] = h.load('components/ReadAloudBtn.tsx');
mocks['@/components/OptionReadAloudButton'] = h.load('components/OptionReadAloudButton.tsx');
const {default: WeeklyQuizLessonActivity} = h.load('components/quiz/WeeklyQuizLessonActivity.tsx');
const {LessonRenderer} = h.load('components/lesson/LessonRenderer.tsx');
const {recordFirstQuizAnswer} = h.load('lib/quiz-first-answer.ts');

// A new card clears its boxes on a real (unmocked) timer once it mounts: let that run before typing.
const settle = () => h.act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
async function type(input, value) {
  const setter = Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set;
  await h.act(async () => { setter.call(input, value); input.dispatchEvent(new win.Event('input', {bubbles: true})); });
}
const checkButton = () => [...root().querySelectorAll('button')].find((b) => /^Check (answer|order)$/i.test(b.textContent.trim()));
// A quiz order's status line ("✓ Order recorded.") shares Check order's row: as a block of its own under the
// button it put Next at 892 on an iPad screen (Level 6 Number Week 4).
const statusBesideCheck = (label) => {
  const line = root().querySelector('[role="status"]');
  assert.ok(line, `${label}: the card shows a status line`);
  assert.equal(line.parentElement, checkButton()?.parentElement, `${label}: the status line sits in Check order's row`);
};
const locked = () => root().querySelector('fieldset[data-quiz-answer-locked]');

// The session quiz: results held the way app/session/page.tsx holds them (recordFirstQuizAnswer).
async function quizCard(activityType, questionData, level = 6) {
  const state = {results: {}};
  function Holder() {
    const [results, setResults] = React.useState({});
    state.results = results;
    return React.createElement(WeeklyQuizLessonActivity, {
      activity: {activityType, weight: 1, config: {}}, questionData, prompt: questionData.prompt, realmId: 'number', level,
      result: results.q1, onRecord: (answer) => setResults((prev) => recordFirstQuizAnswer(prev, 'q1', answer)),
    });
  }
  await h.render(Holder, {});
  await settle();
  return state;
}

let passed = 0;
try {
  // 1. Typed: a wrong number, then the right one.
  {
    const state = await quizCard('typed_response', {kind: 'typed_response', prompt: 'What is 7 × 8?', answer: '56', placeholder: 'Type your answer'});
    const box = root().querySelector('input');
    await type(box, '54'); await h.click(checkButton());
    assert.equal(state.results.q1?.correct, false, 'typed: the wrong answer is recorded');
    assert.equal(state.results.q1?.response, '54');
    assert.ok(locked(), 'typed: the card locks once the answer is recorded');
    assert.ok(box.disabled || box.closest('fieldset').disabled, 'typed: the box cannot be edited');
    assert.ok(checkButton().disabled || checkButton().closest('fieldset').disabled, 'typed: Check answer is disabled');
    await type(box, '56'); await h.click(checkButton());
    assert.equal(state.results.q1.correct, false, 'typed: a second check does not replace the first answer');
    assert.equal(state.results.q1.response, '54', 'typed: the review keeps the first answer');
    passed++;
  }
  // 2. Fraction boxes: Simplify 12/18. 4/6 (equal, not simplest) is wrong; 2/3 afterwards must not count.
  {
    const state = await quizCard('typed_response', {kind: 'typed_response', prompt: 'Simplify 12/18.', answer: '2/3', placeholder: 'Type the fraction'});
    const boxes = [...root().querySelectorAll('input')];
    const top = boxes.find((b) => /numerator/i.test(b.getAttribute('aria-label') ?? '')) ?? boxes[0];
    const bottom = boxes.find((b) => /denominator/i.test(b.getAttribute('aria-label') ?? '')) ?? boxes[1];
    assert.ok(top && bottom && top !== bottom, 'fraction: the card shows fraction boxes');
    await type(top, '4'); await type(bottom, '6'); await h.click(checkButton());
    assert.equal(state.results.q1?.correct, false, 'fraction: 4/6 is not in simplest form, so it is wrong');
    assert.ok(locked(), 'fraction: the card locks once the answer is recorded');
    await type(top, '2'); await type(bottom, '3'); await h.click(checkButton());
    assert.equal(state.results.q1.correct, false, 'fraction: 2/3 after 4/6 does not replace the first answer');
    assert.equal(state.results.q1.response, '4/6', 'fraction: the review keeps 4/6');
    passed++;
  }
  // 3. Tap-in-order (the Level 6 Week 4 integer order on a number line). A wrong tap is not an answer and
  //    is not marked: the child places every card, then Check order records the whole order once.
  {
    const question = {kind: 'number_order', prompt: 'Order from smallest to largest.', numbers: [0, -4, 3], correctOrder: ['-4', '0', '3'], ascending: true,
      visual: {type: 'integer_number_line', min: -6, max: 6, highlightedValues: [-4, 0, 3], emphasis: 'compare'}};
    const state = await quizCard('number_order', question, 6);
    const card = (value) => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === value);
    await h.click(card('0'));
    await h.flushTimers();
    assert.equal(state.results.q1, undefined, 'tap order: a wrong first tap records nothing');
    assert.equal(locked(), null, 'tap order: a wrong first tap does not lock the card');
    assert.doesNotMatch(card('0').className, /rose/, 'tap order: the wrong tap is not flashed pink');
    await h.click(checkButton());
    assert.equal(state.results.q1, undefined, 'tap order: checking with cards left to place records nothing');
    assert.match(root().textContent, /Place every card, then check\./);
    await h.click(card('-4'));
    await h.click(card('3'));
    await h.flushTimers();
    assert.equal(state.results.q1, undefined, 'tap order: the finished order waits for Check order');
    assert.doesNotMatch(root().textContent, /Final order|Checked left to right/, 'tap order: the card does not show the right order');
    await h.click(checkButton());
    assert.equal(state.results.q1?.correct, false, 'tap order: 0, -4, 3 is recorded wrong');
    assert.equal(state.results.q1.response, '0 → -4 → 3', 'tap order: the review lists the child\'s whole order');
    assert.ok(locked(), 'tap order: the card locks once the order is recorded');
    assert.match(root().textContent, /✓ Order recorded\./);
    statusBesideCheck('tap order: recorded');
    // The locked card can still be read aloud: its speaker is not disabled with the answer inputs.
    const speakers = [...root().querySelectorAll('[data-read-aloud-button]')];
    assert.ok(speakers.length > 0, 'tap order: the card has a read-aloud button');
    for (const speaker of speakers) assert.ok(!speaker.matches(':disabled') && !speaker.parentElement.closest('button:disabled'), 'tap order: read-aloud still works on the locked card');
    assert.ok(card('-4').matches(':disabled'), 'tap order: the answer cards are disabled');
    await h.click(checkButton());
    assert.equal(state.results.q1.response, '0 → -4 → 3', 'tap order: a second check does not replace the order');
    passed++;
  }
  // 3a. The same card in a lesson keeps its per-tap feedback: a wrong tap is reported at once.
  {
    const marks = [];
    await h.render(LessonRenderer, {activity: {activityType: 'number_order', weight: 1, config: {}}, prompt: 'Order from smallest to largest.',
      questionData: {kind: 'number_order', prompt: 'Order from smallest to largest.', numbers: [0, -4, 3], correctOrder: ['-4', '0', '3'], ascending: true},
      onCorrect: () => marks.push('right'), onWrong: (a) => marks.push(a)});
    const card = (value) => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === value);
    await h.click(card('0'));
    assert.deepEqual(marks, ['0'], 'lesson tap order: a wrong tap is reported at once');
    assert.equal(checkButton(), undefined, 'lesson tap order: no Check order button');
    passed++;
  }
  // 3b. Level 6 fraction order: a half-built order is not an answer; the finished order is, and it is final.
  {
    const state = await quizCard('number_order', {kind: 'number_order', prompt: 'Order from smallest to largest.', numbers: [], fractions: ['3/4', '1/4', '1/2'], ascending: true}, 6);
    const cards = () => [...root().querySelectorAll('button[draggable="true"]')];
    await h.click(cards()[0]);
    await h.click(checkButton());
    assert.equal(state.results.q1, undefined, 'fraction order: checking with cards left to place records nothing');
    assert.equal(locked(), null, 'fraction order: the card is still open to finish');
    while (cards().length) await h.click(cards()[0]);
    await h.click(checkButton());
    assert.equal(state.results.q1?.correct, false, 'fraction order: 3/4, 1/4, 1/2 is recorded wrong');
    assert.ok(locked(), 'fraction order: the card locks once the order is recorded');
    assert.match(root().textContent, /Order recorded\./);
    statusBesideCheck('fraction order: recorded');
    assert.doesNotMatch(root().textContent, /change it/i, 'fraction order: the card no longer offers a change');
    passed++;
  }
  // 4. Choice: the first pick is the answer; a second pick does not replace it.
  {
    const state = await quizCard('multiple_choice', {kind: 'multiple_choice', prompt: 'Which is largest?', options: ['0.5', '0.45', '0.405'], answer: '0.5'}, 5);
    const option = (value) => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === value);
    await h.click(option('0.45'));
    assert.equal(state.results.q1?.correct, false, 'choice: the first pick is recorded');
    await h.click(option('0.5'));
    assert.equal(state.results.q1.correct, false, 'choice: a second pick does not replace the first');
    // An option's speaker still reads it aloud on the locked card: a disabled button would swallow its taps.
    const optionSpeakers = [...root().querySelectorAll('[data-read-aloud-kind="option"]')];
    assert.ok(optionSpeakers.length >= 3, 'choice: each option has a speaker');
    for (const speaker of optionSpeakers) assert.ok(!speaker.closest('button:disabled'), 'choice: an option speaker works on the locked card');
    passed++;
  }
  // 4b. Hands-on orders and sorts (Level 3 mass order and g/kg sort, Level 4 length order) used to mark
  //     every tap, so a quiz card locked on its first wrong tap. In a quiz the child places every card;
  //     the last one records the whole order (or sort) once.
  {
    const {QuizPicksContext} = h.load('lib/quiz-picks.ts');
    const {NewLookScope} = h.load('lib/level1-look.tsx');
    const {default: QuizAnswerLock} = h.load('components/quiz/QuizAnswerLock.tsx');
    const {MeasurelandsMassScaleCard} = h.load('components/measurelands/MeasurelandsMassScaleCard.tsx');
    const {MeasurelandsRulerCard} = h.load('components/measurelands/MeasurelandsRulerCard.tsx');
    const {MeasurelandsMassUnitCard} = h.load('components/measurelands/MeasurelandsMassUnitCard.tsx');
    async function handsOnCard(Card, task, level) {
      const state = {results: {}};
      function Holder() {
        const [results, setResults] = React.useState({});
        state.results = results;
        const record = (answer) => setResults((prev) => recordFirstQuizAnswer(prev, 'q1', answer));
        return React.createElement(QuizPicksContext.Provider, {value: true},
          React.createElement(NewLookScope, {level, realm: 'measurement'},
            React.createElement(QuizAnswerLock, {locked: results.q1?.answered === true},
              React.createElement(Card, {task, onCorrect: () => record({correct: true}), onWrong: (response) => record({correct: false, response})}))));
      }
      await h.render(Holder, {});
      return state;
    }
    const enter = (element) => h.act(async () => element.dispatchEvent(new win.KeyboardEvent('keydown', {key: 'Enter', bubbles: true})));
    const byLabel = (label) => root().querySelector(`[aria-label="${label}"]`);
    const button = (text) => [...root().querySelectorAll('button')].find((b) => b.textContent.includes(text));

    const mass = (label, grams) => ({label, emoji: '⚖️', mass: grams, unit: 'g'});
    const massOrder = {kind: 'massScale', scene: 'order', prompt: 'Order lightest to heaviest.', items: [mass('apple', 200), mass('pencil', 10), mass('book', 900)], orderedLabels: ['pencil', 'apple', 'book']};
    let state = await handsOnCard(MeasurelandsMassScaleCard, massOrder, 3);
    await enter(byLabel('Put book on the podium'));
    assert.equal(state.results.q1, undefined, 'mass order: a wrong first tap records nothing');
    assert.equal(locked(), null, 'mass order: a wrong first tap does not lock the card');
    await enter(byLabel('Put pencil on the podium'));
    await enter(byLabel('Put apple on the podium'));
    assert.equal(state.results.q1?.correct, false, 'mass order: book, pencil, apple is recorded wrong');
    assert.equal(state.results.q1.response, 'book, pencil, apple', 'mass order: the review lists the whole order');
    assert.ok(locked(), 'mass order: the card locks once the order is recorded');

    // A half-built quiz order is kept by the quiz, so it is still on the podium after Back and Next (LATER-090).
    {
      const {QuizCardWorkContext} = h.load('lib/quiz-picks.ts');
      const saved = [];
      function KeptOrder() {
        return React.createElement(QuizPicksContext.Provider, {value: true},
          React.createElement(QuizCardWorkContext.Provider, {value: {saved: ['pencil'], save: (work) => saved.push(work)}},
            React.createElement(NewLookScope, {level: 3, realm: 'measurement'},
              React.createElement(MeasurelandsMassScaleCard, {task: massOrder, onCorrect: () => {}, onWrong: () => {}}))));
      }
      await h.render(KeptOrder, {});
      assert.equal(byLabel('Put pencil on the podium'), null, 'mass order: the kept pick is back on the podium');
      await enter(byLabel('Put apple on the podium'));
      assert.deepEqual(saved.at(-1), ['pencil', 'apple'], 'mass order: each pick is kept by the quiz');
    }

    // Undo on a quiz order card takes back the last pick before the order is recorded (Sean, LATER-089); once the
    // order is recorded it is final and Undo is off.
    state = await handsOnCard(MeasurelandsMassScaleCard, massOrder, 3);
    const undo = () => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === 'Undo');
    assert.ok(undo()?.disabled, 'undo: off before any pick');
    await enter(byLabel('Put book on the podium'));
    assert.equal(byLabel('Put book on the podium'), null, 'undo: the pick is on the podium');
    await h.click(undo());
    assert.ok(byLabel('Put book on the podium'), 'undo: the last pick goes back');
    assert.equal(state.results.q1, undefined, 'undo: nothing is recorded');
    for (const item of ['pencil', 'apple', 'book']) await enter(byLabel(`Put ${item} on the podium`));
    assert.equal(state.results.q1?.correct, true, 'undo: the rebuilt order is recorded');
    assert.ok(undo().disabled, 'undo: off once the order is recorded');
    for (const file of ['MassMeasureCard', 'CapacityMeasureCard', 'DurationUnitCard', 'PathTaskCard', 'CompareTaskCard', 'MassScaleCard', 'RulerCard', 'AreaCard', 'AngleCard', 'WeekCycleCard', 'TimeSequenceCard']) {
      assert.match(fs.readFileSync(`components/measurelands/Measurelands${file}.tsx`, 'utf8'), /<OrderUndo /, `${file}: a quiz order card has Undo`);
    }

    const rulerOrder = {kind: 'rulerMeasure', scene: 'order', prompt: 'Order shortest to longest.', orderObjects: [{label: 'crayon', icon: '🖍️', lengthCm: 9}, {label: 'key', icon: '🔑', lengthCm: 5}, {label: 'spoon', icon: '🥄', lengthCm: 15}]};
    state = await handsOnCard(MeasurelandsRulerCard, rulerOrder, 4);
    await h.click(button('spoon'));
    await h.flushTimers();
    assert.equal(state.results.q1, undefined, 'length order: a wrong first tap records nothing');
    assert.equal(locked(), null, 'length order: a wrong first tap does not lock the card');
    await h.click(button('key'));
    await h.click(button('crayon'));
    assert.equal(state.results.q1?.response, 'spoon, key, crayon', 'length order: the whole order is recorded once');
    assert.ok(locked(), 'length order: the card locks once the order is recorded');

    const unitSort = {kind: 'massUnit', scene: 'sort', prompt: 'Sort the objects.', items: [{label: 'feather', emoji: '🪶', unit: 'g'}, {label: 'bike', emoji: '🚲', unit: 'kg'}]};
    state = await handsOnCard(MeasurelandsMassUnitCard, unitSort, 3);
    await enter(byLabel('Sort feather'));
    await h.click(byLabel('Put in Kilograms'));
    assert.equal(state.results.q1, undefined, 'unit sort: a card in the wrong hoop records nothing yet');
    assert.equal(locked(), null, 'unit sort: the card stays open until every card is sorted');
    assert.equal(root().querySelector('[data-hoop-status]'), null, 'unit sort: no card is marked right or wrong');
    await enter(byLabel('Sort bike'));
    await h.click(byLabel('Put in Kilograms'));
    assert.equal(state.results.q1?.response, 'feather in Kilograms, bike in Kilograms', 'unit sort: the whole sort is recorded once');
    assert.ok(locked(), 'unit sort: the card locks once the sort is recorded');

    // A Level 2 mass order keeps the child's order on the podium once it is recorded (it used to empty).
    const {MeasurelandsMassMeasureCard} = h.load('components/measurelands/MeasurelandsMassMeasureCard.tsx');
    const massItem = (id, cubes) => ({id, label: id, cubes, imageSrc: ''});
    const level2Order = {kind: 'massMeasure', scene: 'order', prompt: 'Order them: lightest to heaviest.', items: [massItem('apple', 4), massItem('book', 9), massItem('cup', 2)], orderedIds: ['cup', 'apple', 'book']};
    state = await handsOnCard(MeasurelandsMassMeasureCard, level2Order, 2);
    for (const id of ['book', 'cup', 'apple']) await enter(byLabel(`Put ${id} on the podium`));
    await h.flushTimers();
    assert.equal(state.results.q1?.correct, false, 'Level 2 mass order: the order is recorded');
    assert.equal(root().querySelector('[data-order-podium]')?.getAttribute('data-order-podium'), '3', 'Level 2 mass order: the podium keeps the order given');

    // Level 4 area order and angle order (Week 5 and Week 7 quizzes) take the whole order the same way.
    const {MeasurelandsAreaCard} = h.load('components/measurelands/MeasurelandsAreaCard.tsx');
    const {MeasurelandsAngleCard} = h.load('components/measurelands/MeasurelandsAngleCard.tsx');
    const shape = (label, count) => ({label, emoji: '⬛', gridW: count, gridH: 1, cells: Array.from({length: count}, (_, c) => [c, 0])});
    const areaOrder = {kind: 'area', scene: 'orderArea', prompt: 'Order by area.', orderShapes: [shape('tile', 2), shape('card', 5), shape('mat', 3)]};
    state = await handsOnCard(MeasurelandsAreaCard, areaOrder, 4);
    const shapeButton = (emojiIndex) => [...root().querySelectorAll('button')].filter((b) => b.textContent.includes('⬛'))[emojiIndex];
    await h.click(shapeButton(1));
    await h.flushTimers();
    assert.equal(state.results.q1, undefined, 'area order: a wrong first tap records nothing');
    assert.equal(locked(), null, 'area order: a wrong first tap does not lock the card');
    await h.click(shapeButton(0));
    await h.click(shapeButton(2));
    assert.equal(state.results.q1?.correct, false, 'area order: card, tile, mat is recorded wrong');
    assert.equal(state.results.q1.response, 'card, tile, mat', 'area order: the review lists the whole order');
    assert.ok(locked(), 'area order: the card locks once the order is recorded');

    const angleOrder = {kind: 'angleQuest', scene: 'order', prompt: 'Order the angles.', figures: [{id: 'a', turn: 0.25}, {id: 'b', turn: 0.125}, {id: 'c', turn: 0.375}]};
    state = await handsOnCard(MeasurelandsAngleCard, angleOrder, 4);
    const angleButtons = () => [...root().querySelectorAll('button')].filter((b) => b.querySelector('svg') && !b.hasAttribute('data-read-aloud-button'));
    await h.click(angleButtons()[0]);
    await h.flushTimers();
    assert.equal(state.results.q1, undefined, 'angle order: a wrong first tap records nothing');
    assert.equal(locked(), null, 'angle order: a wrong first tap does not lock the card');
    await h.click(angleButtons()[1]);
    await h.click(angleButtons()[2]);
    assert.equal(state.results.q1?.correct, false, 'angle order: a, b, c is recorded wrong');
    assert.ok(locked(), 'angle order: the card locks once the order is recorded');
    passed++;
  }
  // 4c. The tapped choice stays outlined on a locked card, so after Back and Next the child sees which answer
  //     they gave (LATER-063..066). A card that redraws its buttons as it records still gets the outline;
  //     a speaker and a Check button never do.
  {
    const {default: QuizAnswerLock} = h.load('components/quiz/QuizAnswerLock.tsx');
    async function choiceCard({redraw = false, check = false} = {}) {
      function Holder() {
        const [answer, setAnswer] = React.useState(null);
        const choices = ['10', '7', '5'].map((label) => React.createElement('button', {
          key: redraw && answer ? `${label}-after` : label, type: 'button', onClick: () => !check && setAnswer(label),
        }, label));
        const submit = React.createElement('button', {key: 'check', type: 'button', onClick: () => setAnswer('typed')}, 'Check answer');
        return React.createElement(QuizAnswerLock, {locked: answer !== null}, React.createElement('div', null, ...choices, check ? submit : null));
      }
      await h.render(Holder, {});
    }
    const picked = () => [...root().querySelectorAll('[data-quiz-picked="true"]')].map((b) => b.textContent);
    const button = (text) => [...root().querySelectorAll('button')].find((b) => b.textContent === text);
    await choiceCard();
    assert.deepEqual(picked(), [], 'chosen mark: nothing is outlined before an answer');
    await h.click(button('7'));
    assert.ok(locked(), 'chosen mark: the card locks on the tap');
    assert.deepEqual(picked(), ['7'], 'chosen mark: the tapped choice is outlined');
    await choiceCard({redraw: true});
    await h.click(button('5'));
    assert.deepEqual(picked(), ['5'], 'chosen mark: a choice drawn afresh as the answer is recorded is still outlined');
    await choiceCard({check: true});
    await h.click(button('10'));
    await h.click(button('Check answer'));
    assert.deepEqual(picked(), [], 'chosen mark: Check answer is not an answer choice');
    // The words of each tapped choice reach the quiz, for "Your answer" when a card reports none.
    const heard = [];
    function Words() {
      return React.createElement(QuizAnswerLock, {locked: false, onChoice: (words) => heard.push(words)},
        React.createElement('button', {type: 'button'}, '🖍️ crayon'),
        React.createElement('button', {type: 'button', 'aria-label': 'Jug B'}, React.createElement('svg')),
        React.createElement('button', {type: 'button'}, 'Check answer'));
    }
    await h.render(Words, {});
    await h.click(button('🖍️ crayon'));
    await h.click(root().querySelector('[aria-label="Jug B"]'));
    await h.click(button('Check answer'));
    assert.deepEqual(heard, ['crayon', 'Jug B', null], 'tapped words: a choice\'s words (no emoji), a picture\'s label, and nothing for Check');
    // A keyboard user cannot nudge a locked card's picture (a ruler slides on the arrow keys; LATER-093).
    const nudges = [];
    function Ruler() {
      return React.createElement(QuizAnswerLock, {locked: true}, React.createElement('svg', null, React.createElement('g', {tabIndex: 0, id: 'ruler', onKeyDown: (event) => nudges.push(event.key)})));
    }
    await h.render(Ruler, {});
    await h.act(async () => root().querySelector('#ruler').dispatchEvent(new win.KeyboardEvent('keydown', {key: 'ArrowRight', bubbles: true, cancelable: true})));
    assert.deepEqual(nudges, [], 'locked card: an arrow key does not reach its picture');
    const css = fs.readFileSync('app/globals.css', 'utf8');
    const rule = css.match(/\[data-quiz-answer-locked\] \[data-quiz-picked="true"\] \{([^}]*)\}/)?.[1] ?? '';
    assert.match(rule, /outline: 4px solid #1e1b4b/, 'chosen mark: the outline is plain ink');
    assert.doesNotMatch(rule, /green|red|#(?:16a34a|dc2626|22c55e|ef4444)/i, 'chosen mark: never right or wrong colours');
    passed++;
  }
  // 4d. A Measurelands typed box shows as done once its answer is checked, right or wrong: the box keeps what
  //     was typed and neither it nor Check can be used again (LATER-060; a retyped right answer after a wrong
  //     one used to do nothing while the box looked live). A new question in the same box opens it again.
  {
    const {MeasureTypedNumber} = h.load('components/measurelands/MeasureTypedNumber.tsx');
    const marks = [];
    let askNext = () => {};
    function Box() {
      const [question, setQuestion] = React.useState({label: 'How long is the leaf?', answer: 7});
      askNext = () => setQuestion({label: 'How long is the pond?', answer: 12});
      return React.createElement(MeasureTypedNumber, {label: question.label, unit: 'cm', answer: question.answer, onCorrect: (r) => marks.push(`right ${r}`), onWrong: (r) => marks.push(`wrong ${r}`)});
    }
    await h.render(Box, {});
    const box = () => root().querySelector('input');
    const check = () => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === 'Check');
    await type(box(), '6'); await h.click(check());
    assert.deepEqual(marks, ['wrong 6 cm'], 'typed box: the wrong answer is reported once');
    assert.ok(box().disabled && check().disabled, 'typed box: after a wrong answer the box and Check show as done');
    assert.equal(box().value, '6', 'typed box: the box keeps what was typed');
    assert.equal(root().querySelector('[data-typed-answer]').getAttribute('data-typed-answer'), 'done');
    await h.render(Box, {});
    await type(box(), '7'); await h.click(check());
    assert.ok(box().disabled && check().disabled, 'typed box: after a right answer the box and Check show as done');
    await h.act(async () => askNext());
    assert.ok(!box().disabled, 'typed box: a new question in the same box opens it again');
    passed++;
  }
  // 4e. Enter in a lesson-engine answer box presses Check (LATER-061; Level 6 Number quiz boxes and the Level 4
  //     typed true/false took only the button), once, and never on a locked quiz card.
  {
    // The fraction boxes had no Enter of their own.
    const state = await quizCard('typed_response', {kind: 'typed_response', prompt: 'Simplify 12/18.', answer: '2/3', inputType: 'fraction'});
    const [top, bottom] = root().querySelectorAll('input');
    await type(top, '2'); await type(bottom, '3');
    await h.act(async () => bottom.dispatchEvent(new win.KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true})));
    assert.equal(state.results.q1?.correct, true, 'Enter: the fraction is checked');
    assert.ok(locked(), 'Enter: the quiz card locks once the answer is recorded');
    // Level 4 "Type true or false".
    const truth = await quizCard('typed_response', {kind: 'typed_response', prompt: 'Type true or false: odd + odd is even.', answer: 'true', placeholder: 'true or false', wordChoices: ['true', 'false']}, 4);
    const word = root().querySelector('input');
    await type(word, 'true');
    await h.act(async () => word.dispatchEvent(new win.KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true})));
    assert.equal(truth.results.q1?.correct, true, 'Enter: a typed true or false is checked');
    passed++;
  }
  // 4f. A Level 6 integer order: with every card placed, the card says to tap Check order (LATER-092), as
  //     Next waits for it; nothing is recorded until then.
  {
    const state = await quizCard('number_order', {kind: 'number_order', prompt: 'Order from smallest to largest.', numbers: [0, -4, 3], ascending: true, correctOrder: ['-4', '0', '3']});
    const card = (text) => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === text);
    const status = () => root().querySelector('[role="status"]')?.textContent ?? '';
    await h.click(card('3')); await h.click(card('-4'));
    assert.equal(status(), '', 'integer order: no prompt while cards are still to place');
    await h.click(card('0'));
    assert.match(status(), /Every card is placed\. Tap Check order/, 'integer order: the card prompts Check order once every card is placed');
    statusBesideCheck('integer order: every card placed');
    assert.equal(state.results.q1, undefined, 'integer order: nothing is recorded before Check order');
    passed++;
  }
  // 4g. A Statistica weekly quiz sort shows no live count on its groups (LATER-022): counting is the child's job.
  //     A lesson keeps the counts.
  {
    const {QuizPicksContext} = h.load('lib/quiz-picks.ts');
    const {NewLookScope} = h.load('lib/level1-look.tsx');
    const {default: StatisticaSortCard} = h.load('components/statistica/StatisticaSortCard.tsx');
    const sortTask = {kind: 'statisticaSort', mode: 'hoops', prompt: 'Sort each one into its group.', speakText: 'Sort each one into its group.', categories: [{id: 'w', label: 'Weather'}, {id: 't', label: 'Travel'}], items: [{id: 'a', label: 'Rainy', category: 'w'}, {id: 'b', label: 'Bus', category: 't'}]};
    const counts = () => [...root().querySelectorAll('[aria-label]')].filter((e) => /^\d+ in /.test(e.getAttribute('aria-label'))).length;
    for (const quiz of [true, false]) {
      function Sort() {
        return React.createElement(QuizPicksContext.Provider, {value: quiz},
          React.createElement(NewLookScope, {level: 2, realm: 'statistics'}, React.createElement(StatisticaSortCard, {task: sortTask, onCorrect: () => {}, onWrong: () => {}})));
      }
      await h.render(Sort, {});
      assert.equal(counts(), quiz ? 0 : 2, quiz ? 'statistica sort: no group counts in a quiz' : 'statistica sort: a lesson keeps its group counts');
    }
    passed++;
  }
  // 4h. Level 3 Week 7 "Smaller, equal or larger?": the weekly quiz keeps the paper-corner tester but not the key
  //     that reads it ("Inside = smaller turn…") (LATER-023); lessons keep the key, as they teach the method.
  {
    const {QuizPicksContext} = h.load('lib/quiz-picks.ts');
    const {NewLookScope} = h.load('lib/level1-look.tsx');
    const {MeasurelandsAngleCard} = h.load('components/measurelands/MeasurelandsAngleCard.tsx');
    const compare = {kind: 'angleQuest', scene: 'compareRight', prompt: 'Smaller, equal or larger than a right angle?', angle: {turn: 60}, correctCompare: 'smaller'};
    const key = () => root().textContent.includes('Inside = smaller turn');
    for (const quiz of [true, false]) {
      function Angle() {
        return React.createElement(QuizPicksContext.Provider, {value: quiz},
          React.createElement(NewLookScope, {level: 3, realm: 'measurement'},
            React.createElement(MeasurelandsAngleCard, {task: compare, assessmentMode: quiz, onCorrect: () => {}, onWrong: () => {}})));
      }
      await h.render(Angle, {});
      assert.equal(key(), !quiz, quiz ? 'angle tester: no key in the Level 3 weekly quiz' : 'angle tester: a lesson keeps its key');
    }
    passed++;
  }
  // 4i. Level 7 Number ratio questions: the weekly quiz shows no ratio picture (a bar of equal parts with the total
  //     models the method; LATER-029). The best-buy card keeps its unit prices hidden after a pick (LATER-028).
  {
    await quizCard('multiple_choice', {kind: 'multiple_choice', lessonId: 'y7-w10-l1', prompt: 'Share $40 in the ratio 3:5. How much is the first share?', answer: '$15', options: ['$15', '$25', '$8', '$24']}, 7);
    assert.ok(!root().textContent.includes('$40 altogether'), 'ratio: no ratio picture in the quiz');
    const source = fs.readFileSync('components/activities/MultipleChoiceActivity.tsx', 'utf8');
    assert.match(source, /revealUnitRates=\{picked !== null && renderMode !== "quiz"\}/, 'best buy: the quiz keeps unit prices hidden after a pick');
    assert.doesNotMatch(source, /ratioVisual&&renderMode==='quiz'\?<Number7RatioVisual/, 'ratio: the quiz draws the ratio picture beside the choices');
    passed++;
  }
  // 5. A lesson keeps its retry: the same typed card, wrong then right, reports both.
  {
    const marks = [];
    await h.render(LessonRenderer, {activity: {activityType: 'typed_response', weight: 1, config: {}}, prompt: 'What is 7 × 8?', questionData: {kind: 'typed_response', prompt: 'What is 7 × 8?', answer: '56'}, onCorrect: () => marks.push('right'), onWrong: (a) => marks.push(a)});
    await settle();
    const box = root().querySelector('input');
    await type(box, '54'); await h.click(checkButton());
    await type(box, '56'); await h.click(checkButton());
    assert.deepEqual(marks, ['54', 'right'], 'lesson: a child can still try again after a wrong answer');
    assert.equal(locked(), null, 'lesson: nothing is locked');
    passed++;
  }
} finally {
  await h.close();
}

// 6. The session quiz uses this card for every lesson-activity question, recording through recordFirstQuizAnswer,
//    and the hands-on cards are locked the same way.
const session = fs.readFileSync('app/session/page.tsx', 'utf8');
assert.match(session, /<WeeklyQuizLessonActivity[\s\S]{0,600}onRecord=\{\(answer\) => setQuizLessonActivityResults\(\(prev\) => recordFirstQuizAnswer\(prev, question\.id, answer\)\)\}/, 'the session quiz records the first answer of a lesson activity');
assert.ok(!session.includes('<LessonRenderer'), 'the session quiz does not render a lesson card outside the weekly-quiz wrapper');
assert.match(session, /<QuizAnswerLock locked=\{answered\} onChoice=\{\(words\) => \{ quizTappedWordsRef\.current\[question\.id\] = words; \}\}>\s*<TaskRenderer/, 'hands-on quiz cards lock once answered');
// An answered card stays mounted, hidden, while the child is on another question, so Back and Next show the answer.
assert.equal((session.match(/if \(!isCurrent && !(result\?\.)?answered\) return null;/g) ?? []).length, 2, 'answered lesson and hands-on cards stay mounted for Back and Next');

// L5 Chance Week 4 Lesson 3 (Sean, LATER-091): a wrong first comparison ends the card with the worked line from
// the child's own trials; the later step is not asked.
const autoTally = fs.readFileSync('components/chance-hollow/ChanceAutoTallyCard.tsx', 'utf8');
assert.match(autoTally, /setSettled\(true\);\s*onWrong\(frequencyOptions\.find\(\(option\) => option\.id === id\)\?\.label \?\? id, frequencyCorrectLabel, frequencyWorkedLine\);/, 'chance: a wrong first step ends the card with its worked line');

console.log(`PASS quiz answer final: ${passed} weekly-quiz cases keep the first checked answer and lock; a lesson still retries`);
process.exit(0);
