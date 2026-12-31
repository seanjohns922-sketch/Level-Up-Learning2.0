// Level 1 Measurelands Week 7 quiz: the flag ("Which event happened yesterday?") and tomorrow's carriage
// ("What happens tomorrow?") take the child's pick wherever it goes, right or wrong, so the train never shows
// which is right, and the pick comes back after Back and Next. A lesson still takes only the right one.
import assert from 'node:assert/strict';
import React from 'react';
import {domHarness} from './test-support/react-dom-harness.mjs';

const h = domHarness();
const {buildY1MeasurelandsWeek7QuizTasks} = h.load('data/activities/year1Measurelands/week7Quiz.ts');
const {MeasurelandsTimeSequenceCard} = h.load('components/measurelands/MeasurelandsTimeSequenceCard.tsx');
const {QuizPicksContext, QuizCardWorkContext} = h.load('lib/quiz-picks.ts');
const {LessonLevelContext} = h.load('lib/level1-look.tsx');
const root = () => h.document.getElementById('root');
const keyDown = async (el) => h.act(async () => el.dispatchEvent(new h.document.defaultView.KeyboardEvent('keydown', {key: 'Enter', bubbles: true})));

async function show(task, quiz, store) {
  const marks = [];
  const card = React.createElement(MeasurelandsTimeSequenceCard, {task, onCorrect: () => marks.push('right'), onWrong: (a) => marks.push(a)});
  const inQuiz = quiz ? React.createElement(QuizPicksContext.Provider, {value: true}, React.createElement(QuizCardWorkContext.Provider, {value: {saved: store.saved, save: (w) => { store.saved = w; }}}, card)) : card;
  await h.render(() => React.createElement(LessonLevelContext.Provider, {value: 1}, inQuiz), {});
  return marks;
}
// What the train shows: the flagged carriage, and the card in tomorrow's carriage (its label on the last carriage).
const flagOn = () => root().querySelector('[data-flag-on]')?.getAttribute('data-flag-on') ?? null;
const lastCar = () => [...root().querySelectorAll('[data-train-spot]')].at(-1)?.textContent ?? '';

let flags = 0, nexts = 0;
try {
  for (let round = 0; round < 6; round++) for (const task of buildY1MeasurelandsWeek7QuizTasks()) {
    // The flag train is every scene the card does not hand to another one.
    if (task.kind !== 'timeSequence' || ['intro', 'meaning', 'when', 'build', 'sort'].includes(task.scene)) continue;
    for (const pickRight of [false, true]) {
      const store = {saved: undefined};
      if (task.scene === 'next') {
        const value = (task.textOptions ?? []).find((v) => (v === task.correctTextOption) === pickRight);
        const marks = await show(task, true, store);
        const piece = [...root().querySelectorAll('[aria-label]')].find((el) => el.getAttribute('aria-label') === `Put ${value} on tomorrow's carriage`);
        await keyDown(piece);
        assert.deepEqual(marks, [pickRight ? 'right' : value], `${task.prompt}: the pick is marked as given`);
        assert(lastCar().includes(value), `${task.prompt}: ${pickRight ? 'right' : 'wrong'} card ${value} is not in tomorrow's carriage`);
        await show(task, true, store);
        assert(lastCar().includes(value), `${task.prompt}: the card ${value} is gone after Back and Next`);
        assert(!root().querySelector('[aria-label^="Put "]'), `${task.prompt}: the cards are offered again after Back and Next`);
        nexts += 1;
      } else {
        const marks = await show(task, true, store);
        const spots = [...root().querySelectorAll('button[data-train-spot]')];
        const target = spots.find((b) => b.getAttribute('aria-label').endsWith(`: ${task.correctTextOption}`) === pickRight);
        await h.click(target);
        const key = target.getAttribute('data-train-spot');
        assert.equal(marks.length, 1, `${task.prompt}: one mark`);
        assert.equal(marks[0] === 'right', pickRight, `${task.prompt}: the pick is marked as given`);
        assert.equal(flagOn(), key, `${task.prompt}: the ${pickRight ? 'right' : 'wrong'} carriage does not keep the flag`);
        await show(task, true, store);
        assert.equal(flagOn(), key, `${task.prompt}: the flag is gone after Back and Next`);
        flags += 1;
      }
    }
    // A lesson takes only the right one: a wrong flag bounces back.
    if (task.scene !== 'next') {
      const marks = await show(task, false, {});
      const wrong = [...root().querySelectorAll('button[data-train-spot]')].find((b) => !b.getAttribute('aria-label').endsWith(`: ${task.correctTextOption}`));
      await h.click(wrong);
      assert.equal(flagOn(), null, `${task.prompt}: a lesson flag sticks on a wrong carriage`);
      assert.equal(marks.length, 1);
    }
  }
  assert(flags > 0 && nexts > 0, `checked ${flags} flag and ${nexts} tomorrow picks`);
  console.log(`measurelands level 1 quiz train: ${flags} flag picks and ${nexts} tomorrow picks stay where the child put them, right or wrong, and come back after Back and Next`);
} finally {
  await h.close();
}
