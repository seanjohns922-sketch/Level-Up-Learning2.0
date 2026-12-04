// The /session weekly quiz shell is shared by every realm. Its perfect-score
// coach tip once said "Outstanding measuring" on Number quizzes too.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../app/session/page.tsx', import.meta.url), 'utf8');
const tip = source.match(/const QUIZ_PERFECT_SCORE_TIP = "([^"]+)";/)?.[1];
assert.ok(tip, 'perfect-score tip constant exists');
assert.doesNotMatch(tip, /measur|number|pattern|statistic|chance|probabilit|space|shape|geometr/i, `tip must not name a realm skill: ${tip}`);
assert.match(source, /quizHasMistakes \? quizCoachTip : QUIZ_PERFECT_SCORE_TIP/, 'quiz results use the shared tip');
assert.doesNotMatch(source, /Outstanding measuring/, 'no realm-specific perfect-score copy remains');
console.log('PASS: weekly quiz perfect-score tip is realm-neutral.');
