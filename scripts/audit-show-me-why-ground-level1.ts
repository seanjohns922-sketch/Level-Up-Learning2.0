/* "Show me why" audit for Ground and Level 1. Every lesson and weekly quiz question must have a
 * replay or a line on its wrong-answer sheet; no line may ask for a retry (there is none: Next moves on);
 * every replay must be drawable (counts in range, no broken values); never "cyan" in child text.
 * Run: npm run qa:show-me-why-ground-level1
 */
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { groundAnswer } from "@/lib/ground-answer";
import { CONTENT_AGAIN, RETRY, saysCyan } from "./show-me-why-audit-rules";
import { SHOW_ME_WHY_KINDS, showMeWhy, showMeWhyForQuizVisual, wrongSheetText, type QuizVisual, type ReplayPlan } from "@/lib/show-me-why";

let problems = 0;
const failures = new Map<string, number>();
const fail = (key: string) => { problems += 1; failures.set(key, (failures.get(key) ?? 0) + 1); };
const intro = (t: Record<string, unknown>) => t.scene === "intro" || /Intro$/.test(String(t.kind)) || Boolean(t.demo);

function planProblem(plan: ReplayPlan): string | null {
  const text = JSON.stringify(plan);
  if (/null|NaN|undefined|Infinity/.test(text.replace(/"(image|token|tone)":null/g, ""))) return "broken value";
  switch (plan.kind) {
    case "count": return plan.total >= 0 && plan.total <= 30 ? null : "count out of range";
    case "tenFrame": return plan.start >= 0 && plan.add >= 0 && plan.start + plan.add <= 20 ? null : "ten-frame out of range";
    case "hop": { const hops = (plan.to - plan.from) / (plan.step || 1); return Number.isInteger(hops) && hops >= 0 && hops <= 24 ? null : "hops out of range"; }
    case "share": return Number.isInteger(plan.total / plan.groups) && plan.total <= 40 ? null : "uneven share";
    case "blocks": return plan.tens <= 12 && plan.ones <= 9 ? null : "blocks out of range";
    case "columns": return plan.things.every((t) => t.value >= 0 && t.value <= 30) ? null : "column out of range";
    case "route": return plan.moves.length > 0 && plan.moves.length <= 24 ? null : "route out of range";
    default: return null;
  }
}

function audit(where: string, level: "ground" | "level1", task: PracticeTask) {
  const t = task as unknown as Record<string, unknown>;
  if (intro(t)) return;
  const why = showMeWhy(task, {});
  const line = wrongSheetText(level, task, why, level === "ground" ? groundAnswer(task)?.say : null);
  const key = `${where} ${task.kind}`;
  if (!why.plan && !line) fail(`${key}: no replay and no line`);
  if (why.plan) { const problem = planProblem(why.plan); if (problem) fail(`${key}: ${problem}`); }
  if (line && RETRY.test(line.replace(CONTENT_AGAIN, ""))) fail(`${key}: asks for a retry: "${line}"`);
  if (saysCyan(`${line} ${JSON.stringify(why.plan)}`)) fail(`${key}: says cyan`);
  // LATER-052: the sheet is one worked line, not the replay line and the tip both naming today.
  if (line && (line.match(/\bToday is \w+day\b/g) ?? []).length > 1) fail(`${key}: says today twice: "${line}"`);
}

const levelOf = (id: string): "ground" | "level1" => (/^(y0|ground)/.test(id) ? "ground" : "level1");
const D = ["easy", "medium", "hard"] as const;
const ctx = (i: number) => ({ secondsLeft: Math.max(0, 540 - i * 9), totalSeconds: 540, elapsedSeconds: i * 9, difficulty: D[i % 3], round: i });
const N = 24;

for (let w = 1; w <= 12; w++) {
  const prep = await import(`@/data/activities/prep/week${w}`);
  const y1 = await import(`@/data/activities/year1/week${w}`);
  for (let l = 1; l <= 3; l++) for (const d of D) for (let i = 0; i < N; i++) {
    audit(`y0-w${w}-l${l}`, "ground", prep[`generatePrepWeek${w}Task`](`y0-w${w}-l${l}`, d));
    const id = `y1-w${w}-l${l}`;
    audit(id, "level1", [4, 5, 6, 7].includes(w) ? y1[`generateWeek${w}Task`](id, ctx(i), d) : y1[`generateWeek${w}Task`](id, d));
  }
}
const pm = await import("@/data/activities/prepMeasurelands/registry");
const ym = await import("@/data/activities/year1Measurelands/registry");
for (let w = 1; w <= 8; w++) for (let l = 1; l <= 3; l++) for (const d of D) for (let i = 0; i < N; i++) {
  const g = pm.resolvePrepMeasurelandsLessonTask(`y0-measurement-w${w}-l${l}`, d); if (g) audit(`y0-measurement-w${w}-l${l}`, "ground", g);
  const y = ym.resolveY1MeasurelandsLessonTask(`y1-measurement-w${w}-l${l}`, d); if (y) audit(`y1-measurement-w${w}-l${l}`, "level1", y);
}
const sg = await import("@/data/activities/starpath/ground/index");
const s1 = await import("@/data/activities/starpath/level1/index");
for (const [id, content] of [...Object.entries(sg.GROUND_LESSON_CONTENT), ...Object.entries(s1.LEVEL_ONE_LESSON_CONTENT)]) {
  const set = content.createTaskSet();
  for (const activity of set.activities) for (let i = 0; i < N; i++) audit(id, levelOf(id), activity(ctx(i)));
}
const st = await import("@/data/activities/statistica/level1");
for (const id of st.STATISTICA_LEVEL1_LESSON_IDS) {
  const set = st.getStatisticaLevel1TaskSet(id)!;
  for (const activity of set.activities) for (let i = 0; i < N; i++) audit(id, "level1", activity(ctx(i)));
}

// Weekly quizzes made of lesson tasks
for (let w = 1; w <= 8; w++) { const m = await import(`@/data/activities/prepMeasurelands/week${w}Quiz`); for (const task of m[`buildMeasurelandsWeek${w}QuizTasks`]()) audit(`quiz y0-measurement-w${w}`, "ground", task); }
for (let w = 1; w <= 7; w++) { const m = await import(`@/data/activities/year1Measurelands/week${w}Quiz`); for (const task of m[`buildY1MeasurelandsWeek${w}QuizTasks`]()) audit(`quiz y1-measurement-w${w}`, "level1", task); }
const gq = await import("@/data/activities/starpath/ground/week1Quiz");
for (let w = 1; w <= 8; w++) for (const task of gq.getStarpathQuizTasks("ground", w) ?? []) audit(`quiz ground-space-w${w}`, "ground", task);
const sq: Record<string, () => PracticeTask[]> = await import("@/data/activities/starpath/level1/quizTasks");
for (let w = 1; w <= 7; w++) for (const task of sq[`buildLevelOneWeek${w}QuizBank`]()) audit(`quiz y1-space-w${w}`, "level1", task);
const tq = await import("@/data/activities/statistica/weeklyQuizBank");
for (let w = 1; w <= 6; w++) for (const task of tq.getStatisticaWeeklyQuizTasks(1, w) ?? []) audit(`quiz y1-statistics-w${w}`, "level1", task);

// Number weekly quizzes: picture questions replay from their picture.
const pq = await import("@/data/quizzes/prepNumberNexus");
const nq = await import("@/data/quizzes/year1NumberNexus");
let pictures = 0, replays = 0;
for (let w = 1; w <= 12; w++) for (const q of [...pq.buildPrepNumberNexusWeeklyQuiz(w), ...(w === 11 ? [] : nq.buildYear1NumberNexusWeeklyQuiz(w))] as { id: string; visual?: QuizVisual; correctValue?: string; options?: string[]; correctIndex?: number }[]) {
  if (!q.visual) continue;
  pictures += 1;
  const correct = q.correctValue ?? (q.options && q.correctIndex != null ? q.options[q.correctIndex] : null);
  const why = showMeWhyForQuizVisual(q.visual, correct);
  if (why.plan) { replays += 1; const problem = planProblem(why.plan); if (problem) fail(`quiz ${q.id}: ${problem}`); }
  else fail(`quiz ${q.id} (${String((q.visual as { type?: string }).type)}): picture has no replay`);
}

if (SHOW_ME_WHY_KINDS.length < 100) fail(`only ${SHOW_ME_WHY_KINDS.length} task kinds have a replay builder`);
for (const [key, n] of failures) console.error(`FAIL (${n}) ${key}`);
console.log(problems ? `show-me-why: ${problems} problems` : `show-me-why: every Ground and Level 1 question has a replay or a line; no retry wording; all ${pictures} number quiz pictures replay`);
process.exit(problems ? 1 : 0);
