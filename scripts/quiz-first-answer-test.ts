// A weekly quiz scores and reviews the child's FIRST answer to a hands-on question. Many cards let a
// child try again after a wrong answer, as lessons do; in the Number Nexus and Measurelands session
// quiz that retry used to overwrite the wrong answer with a right one (fixed 30 Dec 2026).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { recordFirstQuizAnswer, recordQuizInteraction } from "@/lib/quiz-first-answer";
import { recordReviewAnswer } from "@/lib/practice-task-answer";

// 1. Wrong, then a retry that is right: the wrong answer and its review stay.
const review = recordReviewAnswer("6", "8");
const wrong = recordFirstQuizAnswer({}, "mq1", { correct: false, review });
const retried = recordFirstQuizAnswer(wrong, "mq1", { correct: true });
assert.equal(retried, wrong, "a retry leaves the results untouched");
assert.deepEqual(retried.mq1, { attempted: true, answered: true, correct: false, review });

// 2. Right, then a later wrong tap: still right.
const right = recordFirstQuizAnswer({}, "mq2", { correct: true });
assert.equal(recordFirstQuizAnswer(right, "mq2", { correct: false, review }).mq2!.correct, true);

// 3. Touching a build card before answering is not an answer: the first answer still counts.
const touched = recordQuizInteraction({}, "mq3");
assert.deepEqual(touched.mq3, { attempted: true, correct: false });
assert.equal(recordQuizInteraction(touched, "mq3"), touched);
assert.equal(recordFirstQuizAnswer(touched, "mq3", { correct: true }).mq3!.correct, true);
assert.equal(recordQuizInteraction(right, "mq2"), right, "touching after answering changes nothing");

// 4. Other questions are kept.
const both = recordFirstQuizAnswer(wrong, "mq4", { correct: true });
assert.equal(both.mq1, wrong.mq1);
assert.equal(both.mq4!.correct, true);

// 5. The session quiz records every hands-on answer through these, and locks the card once answered.
const session = fs.readFileSync(path.join(process.cwd(), "app/session/page.tsx"), "utf8");
const block = session.slice(session.indexOf('if (question.kind !== "practiceTask" || !question.practiceTask) return null;'), session.indexOf('<WeeklyQuizLessonActivity'));
assert.ok(block.includes("<TaskRenderer"), "found the session quiz's hands-on block");
for (const callback of ["markCorrect", "markCorrectSoft", "markWrong"]) {
  assert.match(block, new RegExp(`${callback}: [^\\n]*(\\n[^\\n]*)?recordFirstQuizAnswer\\(`), `${callback} must keep the first answer`);
}
assert.match(block, /markAttempted: [^\n]*recordQuizInteraction\(/, "markAttempted must not count as an answer");
assert.ok(!/\[currentQuiz\.id\]: \{ attempted: true, correct: (true|false)/.test(block), "no callback writes a result directly");
assert.match(block, /const answered = quizLessonActivityResults\[question\.id\]\?\.answered === true;[\s\S]*<QuizAnswerLock locked=\{answered\} onChoice=\{\(words\) => \{ quizTappedWordsRef\.current\[question\.id\] = words; \}\}>\s*<TaskRenderer/, "an answered card takes no retry");
assert.match(block, /assessmentMode\s+weeklyQuiz/, "the session quiz passes the weekly-quiz switch");

console.log("PASS quiz first answer: a retry never replaces the first hands-on answer; the card locks once answered");
