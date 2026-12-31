// Level 3 Measurelands Week 1 weekly quiz: the slide-the-ruler cards give no help. Lining the ruler up with 0
// is the week's skill, so the quiz card shows no line about where 0 is, no red 0, pointer or dashed start
// line, and its answers never wait for the ruler. Lessons keep all of that.
import assert from 'node:assert/strict';
import React from 'react';
import {domHarness} from './test-support/react-dom-harness.mjs';

const h = domHarness();
const {getY3MeasurelandsLessonQuizContribution} = h.load('data/activities/year3Measurelands/registry.ts');
const {MeasurelandsRulerCard} = h.load('components/measurelands/MeasurelandsRulerCard.tsx');
const {LessonLevelContext} = h.load('lib/level1-look.tsx');
const {rulerLineUpTask, settleQuizRuler} = h.load('lib/measurelands-level3-hands-on.ts');
const {showMeWhyRealmReview} = h.load('lib/show-me-why-realms.ts');
const HINT = /Lined up!|Slide the ruler|starts after 0|past the end of|answers wake up/;
const RED = '#C81E1E';
let quizCards = 0;
try {
  for (let l = 1; l <= 3; l++) {
    for (const task of getY3MeasurelandsLessonQuizContribution(`y3-measurement-w1-l${l}`)) {
      if (!rulerLineUpTask(task)) continue;
      for (const weeklyQuiz of [true, false]) {
        const picks = [];
        const Card = () => React.createElement(LessonLevelContext.Provider, {value: 3}, React.createElement(MeasurelandsRulerCard, {task, assessmentMode: true, weeklyQuiz, onCorrect: () => picks.push('right'), onWrong: (a) => picks.push(a)}));
        await h.render(Card, {});
        const root = h.document.getElementById('root');
        const text = root.textContent;
        const html = root.innerHTML;
        const buttons = [...root.querySelectorAll('button')].filter((b) => / cm$/.test(b.textContent.trim()));
        assert.equal(root.querySelector('[data-ruler-line-up]')?.getAttribute('data-ruler-line-up') !== 'lined', true, `${task.prompt}: the ruler starts off 0`);
        if (weeklyQuiz) {
          quizCards += 1;
          assert(!HINT.test(text), `${task.prompt}: the weekly quiz ruler card shows hint text: "${text.match(HINT)?.[0]}"`);
          assert(!html.includes(RED), `${task.prompt}: the weekly quiz ruler card shows the red 0, pointer or start line`);
          assert(buttons.length && buttons.every((b) => !b.disabled), `${task.prompt}: the weekly quiz answers wait for the ruler`);
          // A reading picked off a ruler not on 0 is marked as the child gives it: a wrong number is wrong.
          const wrong = buttons.find((b) => b.textContent.trim() !== `${task.correctAnswer} cm`);
          await h.click(wrong);
          assert.deepEqual(picks, [wrong.textContent.trim()], `${task.prompt}: a misread reading is marked wrong`);
          // The review says why: the end goes on the 0 mark, then read where it stops.
          const review = showMeWhyRealmReview(task, {picked: wrong.textContent.trim(), correctAnswer: `${task.correctAnswer} cm`}, true).line ?? '';
          assert(/0 mark/.test(review) && review.includes(`${task.correctAnswer} cm`), `${task.prompt}: the review does not explain lining up with 0: "${review}"`);
        } else {
          assert(HINT.test(text), `${task.prompt}: the lesson ruler keeps its line-up help`);
          assert(html.includes(RED), `${task.prompt}: the lesson ruler keeps its red 0`);
          assert(buttons.every((b) => b.disabled), `${task.prompt}: lesson answers wait for the ruler`);
        }
      }
    }
  }
  assert(quizCards > 0, 'no Week 1 quiz ruler cards were found');
  // The quiz ruler settles on half centimetres, 0 no different from any other place.
  assert.equal(settleQuizRuler(0.3, 2.5), 0.5);
  assert.equal(settleQuizRuler(-0.3, 2.5), -0.5);
  assert.equal(settleQuizRuler(1.2, 2.5), 1);
  assert.equal(settleQuizRuler(9, 2.5), 2.5);
  console.log(`measurelands level 3 quiz ruler: ${quizCards} Week 1 quiz ruler cards give no line-up help; lessons keep it`);
} finally {
  await h.close();
}
