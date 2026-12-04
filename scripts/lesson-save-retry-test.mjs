// A lesson whose end-of-lesson save fails (Wi-Fi drop as the timer ends) must
// not be lost when the student leaves the reflection screen: leaving retries
// the save, and the student stays on the screen until it succeeds.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { domHarness } from './test-support/react-dom-harness.mjs';

const empty = () => null;
const mocks = {
  '@/lib/live-class-client': { trackLiveLearningEvent: () => {}, clearIdleLiveEventTimer: () => {}, scheduleIdleLiveEvent: () => {} },
  '@/lib/brain-break-settings': { getBrainBreakSchedule: () => [] },
  '@/lib/speak': { speak: () => {}, stop: () => {}, useSpeakState: () => ({}), useAutoReadSetting: () => ({ autoReadEnabled: false }), useSpeechInteractionReady: () => false },
  '@/components/lesson/SurgeAmbience': { __esModule: true, default: empty },
  '@/components/lesson/NexusActivation': { __esModule: true, default: empty },
  '@/components/lesson/ComboActivation': { __esModule: true, default: empty },
  '@/lib/supabase': { supabase: { rpc: async () => ({ data: null, error: null }) } },
};
function walk(dir) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${f.name}`;
    if (f.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(p)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/from ['"]([^'"]+\.css)['"]/g)) mocks[m[1]] = { __esModule: true, default: new Proxy({}, { get: (_, key) => String(key) }) };
  }
}
walk('components'); walk('lib');
const h = domHarness(mocks);
globalThis.localStorage = h.document.defaultView.localStorage;
globalThis.sessionStorage = h.document.defaultView.sessionStorage;
const oldInterval = globalThis.setInterval, oldClear = globalThis.clearInterval;
const intervals = new Map(); let id = 0;
globalThis.setInterval = fn => { intervals.set(++id, fn); return id; };
globalThis.clearInterval = i => intervals.delete(i);
const button = text => [...h.document.querySelectorAll('button')].find(b => b.textContent.trim() === text);
try {
  const { Year2LessonEngine } = h.load('components/lesson/Year2LessonEngine.tsx');
  const lesson = { id: 'y3-w1-l1', week: 1, lesson: 1, title: 'Place value', focus: 'Place value', activities: ['fast_thinking', 'reasoning', 'apply_create'].map(rotationRole => ({ activityType: 'multiple_choice', weight: 1, config: { rotationRole, lessonStructure: '8_minute_rotation' } })) };
  let saved = false, finishCalls = 0, exits = 0;
  await h.render(Year2LessonEngine, {
    lesson, realmId: 'number', levelNumber: 3,
    onTimedComplete: () => {}, // first save attempt fails (offline): nothing to do here
    onExit: () => exits++,
    onFinish: async () => { finishCalls++; return saved; },
    questionGenerator: () => ({ kind: 'multiple_choice', prompt: 'One plus one?', options: ['2', '3'], answer: '2' }),
  });
  const resume = [...h.document.querySelectorAll('button')].find(b => b.textContent.includes('Resume Lesson'));
  if (resume) await h.click(resume);
  await h.act(async () => { for (let n = 0; n < 540; n++) for (const tick of [...intervals.values()]) tick(); });
  await h.click(button('Continue')); // Coach Review comes first
  assert.match(h.document.body.textContent, /How confident do you feel now/);

  await h.click(button('Got it'));
  assert.equal(finishCalls, 1);
  assert.match(h.document.body.textContent, /How confident do you feel now/, 'unsaved lesson keeps the student on the reflection');
  assert.ok(!button('Got it').disabled, 'student can try again');

  saved = true;
  await h.click(button('Got it'));
  assert.equal(finishCalls, 2);
  assert.doesNotMatch(h.document.body.textContent, /How confident do you feel now/, 'saved lesson leaves the reflection');
  assert.equal(exits, 0, 'onFinish replaces the plain exit');
  console.log('PASS: failed end-of-lesson save keeps the student on the reflection and retries before leaving.');
} finally {
  globalThis.setInterval = oldInterval; globalThis.clearInterval = oldClear;
  delete globalThis.localStorage; delete globalThis.sessionStorage;
  await h.close();
}
process.exit(0);
