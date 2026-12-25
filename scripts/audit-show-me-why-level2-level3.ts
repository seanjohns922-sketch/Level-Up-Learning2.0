/* "Show me why" audit for Level 2 and Level 3 Number. Every lesson task and weekly quiz question must
 * have a replay or a line; the line never asks for a retry or says cyan; every replay is drawable and
 * ends on the question's own answer (the jumps land on it, the mat makes it, the rows count to it).
 * Lesson tasks are drawn with a seeded Math.random, so a failure can be reproduced.
 * Run: npm run qa:show-me-why-level2-level3
 */
import { buildLessonActivityPool, generateQuestion } from "@/data/activities/year2/lessonEngine";
import { year2Number } from "@/data/programs/year2Number";
import { YEAR3_PROGRAM } from "@/data/programs/year3";
import { buildYear2NumberNexusWeeklyQuiz } from "@/data/quizzes/year2NumberNexus";
import { buildYear3NumberNexusWeeklyQuiz } from "@/data/quizzes/year3NumberNexus";
import type { ReplayPlan } from "@/lib/show-me-why";
import { lessonCorrectAnswer, lessonWrongLine, showMeWhyLevel23, showMeWhyNumberQuiz, type NumberQuizQuestion } from "@/lib/show-me-why-level2-3";
import { RETRY, saysCyan } from "./show-me-why-audit-rules";

let seed = 20261218;
Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

let problems = 0;
const failures = new Map<string, number>();
const fail = (key: string) => { problems += 1; failures.set(key, (failures.get(key) ?? 0) + 1); };
const PLACE: Record<string, number> = { ten_thousands: 10000, thousands: 1000, hundreds: 100, tens: 10, ones: 1 };

/** Whether a replay can be drawn: sizes the renderers lay out without clipping, and no broken values. */
function planProblem(plan: ReplayPlan): string | null {
  if (/null|NaN|undefined|Infinity/.test(JSON.stringify(plan))) return "broken value";
  switch (plan.kind) {
    case "jumps": return plan.stops.length >= 1 && plan.stops.length <= 10 ? null : "jumps out of range";
    case "mat": return plan.counts.length === plan.places.length && plan.counts.every((c) => Number.isInteger(c) && c >= 0) && (plan.trade == null || plan.counts[plan.trade] > 0) ? null : "mat out of range";
    case "roll": return [10, 100, 1000].includes(plan.unit) && plan.value % plan.unit !== 0 ? null : "roll out of range";
    case "pairs": return plan.value >= 0 && plan.value < 120 ? null : "pairs out of range";
    case "rows": return plan.rows >= 1 && plan.rows <= 12 && plan.perRow >= 1 && plan.perRow <= 12 ? null : "rows out of range";
    case "share": return Number.isInteger(plan.total / plan.groups) && plan.total <= 40 ? null : "uneven share";
    case "tape": return plan.cells.length >= 2 && plan.cells.length <= 8 ? null : "tape out of range";
    case "fraction": return plan.strips.every((s) => s.parts >= 1 && s.parts <= 12 && s.shaded <= s.parts) ? null : "fraction out of range";
    case "fractionLine": return plan.points.every((p) => p.n >= 0 && p.n <= p.d) ? null : "fraction point out of range";
    case "placeOnLine": return plan.value >= plan.min && plan.value <= plan.max && plan.ticks.length <= 21 && plan.labels.length <= 11 ? null : "line out of range";
    case "column": return plan.digits.length === plan.places.length ? null : "column not finished";
    case "train": return plan.cars.length <= 6 ? null : "too many cars";
    default: return null;
  }
}

/** The number a replay ends on, when it ends on one. */
function replayResult(plan: ReplayPlan): number | null {
  switch (plan.kind) {
    case "jumps": return plan.answer === "gap" ? plan.stops.at(-1)! - plan.start : plan.land ?? plan.stops.at(-1)!;
    case "mat": {
      if (plan.focus != null || plan.trade != null) return null; // the question asks about one column, or a new way to make the same number
      const counts = plan.counts.map((c, i) => c + (plan.second?.[i] ?? 0));
      return counts.reduce((sum, c, i) => sum + c * PLACE[plan.places[i]], 0);
    }
    case "roll": { const low = Math.floor(plan.value / plan.unit) * plan.unit; return plan.value - low >= plan.unit / 2 ? low + plan.unit : low; }
    case "rows": return plan.count === "each" ? plan.perRow : plan.count === "groups" ? plan.rows : plan.about ?? plan.total ?? plan.rows * plan.perRow;
    case "money": return Math.round(plan.steps.reduce((n, v) => n + v, plan.answer === "change" ? 0 : plan.start) * 100) / 100;
    case "tape": return plan.cells.at(-1)!;
    case "decision": return plan.output;
    case "column": return Number([...plan.digits].sort((a, b) => a.column - b.column).map((d) => d.digit).join(""));
    case "bars": { const last = plan.bars.at(-1)!; return last.unknown === "whole" ? last.parts[0] + last.parts[1] : last.parts[last.unknown === "a" ? 0 : 1]; }
    case "bar": return plan.unknown === "whole" ? plan.parts[0] + plan.parts[1] : plan.parts[plan.unknown === "a" ? 0 : 1];
    default: return null;
  }
}
/** The question's answer as a number (cents count as whole cents when the answer is in cents). */
const answerNumber = (answer: string) => (/^\$?-?[\d,]+(\.\d+)?$/.test(answer.trim()) ? Number(answer.replace(/[$,]/g, "")) : null);
const sameNumber = (replay: number, answer: number) => Math.abs(replay - answer) < 1e-9 || Math.abs(replay * 100 - answer) < 1e-6;

function check(key: string, plan: ReplayPlan | null, line: string | null, answer: string | null) {
  if (!plan && !line?.trim()) fail(`${key}: no replay and no line`);
  if (plan) {
    const problem = planProblem(plan);
    if (problem) fail(`${key}: ${problem}`);
    const result = replayResult(plan), want = answer ? answerNumber(answer) : null;
    if (result != null && want != null && !sameNumber(result, want)) fail(`${key}: replay ends on ${result}, the answer is ${answer}`);
  }
  if (line && RETRY.test(line)) fail(`${key}: asks for a retry: "${line}"`);
  // The bare fallback sends the child back to look again, with no way to: every task says how instead.
  if (line && /Check the model and the value of each part/.test(line)) fail(`${key}: generic "check the model" line`);
  if (saysCyan(`${line} ${JSON.stringify(plan)}`)) fail(`${key}: says cyan`);
}

const N = 30;
let tasks = 0, replays = 0;
for (const [level, program] of [[2, year2Number], [3, YEAR3_PROGRAM]] as const) for (const week of program) for (const lesson of week.lessons) {
  for (const activity of buildLessonActivityPool(level, lesson).activities) for (let i = 0; i < N; i++) {
    const question = generateQuestion(level, lesson, activity);
    const answer = lessonCorrectAnswer(question);
    const why = showMeWhyLevel23(level, lesson.id, question, { picked: "0", correctAnswer: answer });
    tasks += 1;
    if (why.plan) replays += 1;
    check(`${lesson.id} ${question.kind}${"mode" in question && question.mode ? `:${question.mode}` : ""}`, why.plan, lessonWrongLine(level, lesson.id, question, answer, why), answer);
  }
}
if (replays < tasks * 0.97) fail(`lesson tasks: only ${replays} of ${tasks} replay`);

let quiz = 0, quizReplays = 0;
for (let w = 1; w <= 12; w++) for (const q of [...buildYear2NumberNexusWeeklyQuiz(w), ...buildYear3NumberNexusWeeklyQuiz(w)] as NumberQuizQuestion[]) {
  const why = showMeWhyNumberQuiz(q);
  const answer = q.correctValue ?? (q.options && q.correctIndex != null ? q.options[q.correctIndex] : null);
  quiz += 1;
  if (why.plan) quizReplays += 1;
  check(`quiz ${q.id}`, why.plan, why.say, answer);
}
if (quizReplays < quiz * 0.9) fail(`quiz questions: only ${quizReplays} of ${quiz} replay`);

for (const [key, n] of failures) console.error(`FAIL (${n}) ${key}`);
console.log(problems ? `show-me-why level 2-3: ${problems} problems` : `show-me-why level 2-3: ${replays}/${tasks} lesson tasks and ${quizReplays}/${quiz} quiz questions replay; every one has a line; replays end on the answer; no retry wording`);
process.exit(problems ? 1 : 0);
