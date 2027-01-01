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
  // 3. Hands-on: put numbers in order. A wrong card first, then the right order, must stay wrong.
  {
    const state = await quizCard('number_order', {kind: 'number_order', prompt: 'Put the numbers in order from smallest to largest.', numbers: [34, 12, 56], ascending: true}, 3);
    const card = (value) => [...root().querySelectorAll('button')].find((b) => b.textContent.trim() === value);
    await h.click(card('56'));
    await h.flushTimers();
    assert.equal(state.results.q1?.correct, false, 'order: the wrong first card is recorded');
    assert.ok(locked(), 'order: the card locks once the answer is recorded');
    for (const value of ['12', '34', '56']) await h.click(card(value));
    await h.flushTimers();
    assert.equal(state.results.q1.correct, false, 'order: finishing the order afterwards does not replace the first answer');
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
assert.match(session, /<QuizAnswerLock locked=\{answered\}>\s*<TaskRenderer/, 'hands-on quiz cards lock once answered');
// An answered card stays mounted, hidden, while the child is on another question, so Back and Next show the answer.
assert.equal((session.match(/if \(!isCurrent && !(result\?\.)?answered\) return null;/g) ?? []).length, 2, 'answered lesson and hands-on cards stay mounted for Back and Next');

console.log(`PASS quiz answer final: ${passed} weekly-quiz cases keep the first checked answer and lock; a lesson still retries`);
process.exit(0);
