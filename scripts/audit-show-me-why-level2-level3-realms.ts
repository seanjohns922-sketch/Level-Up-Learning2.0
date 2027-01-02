/* "Show me why" guard for the Level 2 and 3 realms: Measurelands, Starpath, Statistica (Levels 2
 * and 3), Chance Hollow and Pattern Peaks (Level 3). Every lesson task (seeded) and weekly quiz
 * question that can be answered wrongly must show a replay or a line; the line names the method and
 * never asks for a retry or says cyan; replays must be drawable. Teaching intro cards are skipped.
 * Run: npm run qa:show-me-why-level2-level3-realms
 */
import { getQuestionCorrectAnswer } from "@/lib/lesson-answer";
import { patternWrongLine, realmWrongSheetText, showMeWhyPattern, showMeWhyRealmReview, showMeWhyRealmTask } from "@/lib/show-me-why-realms";
import { authoredTip, joinLines } from "@/lib/show-me-why";
import { practiceTaskReview } from "@/lib/practice-task-answer";
import { ALL_ACTIVITIES } from "@/data/activities/year3Measurelands/durationActivities";
import type { ReplayPlan } from "@/lib/show-me-why";
import { RETRY, saysCyan } from "./show-me-why-audit-rules";

let seed = 20261227;
Math.random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

type Item = { realm: string; level: 2 | 3; where: string; quiz: boolean; task: any };
async function collect(rounds = 12): Promise<Item[]> {
  const out: Item[] = [];
  const add = (realm: string, level: 2 | 3, where: string, quiz: boolean, task: any) => { if (task) out.push({ realm, level, where, quiz, task }); };
  const D = ["easy", "medium", "hard"] as const;
  const ctx = (i: number) => ({ secondsLeft: Math.max(0, 540 - i * 9), totalSeconds: 540, elapsedSeconds: i * 9, difficulty: D[i % 3], round: i });
  const m2 = await import("@/data/activities/year2Measurelands/registry");
  const m3 = await import("@/data/activities/year3Measurelands/registry");
  for (let w = 1; w <= 8; w++) for (let l = 1; l <= 3; l++) {
    const id2 = `y2-measurement-w${w}-l${l}`, id3 = `y3-measurement-w${w}-l${l}`;
    for (const d of D) for (let i = 0; i < rounds; i++) {
      if (m2.isY2MeasurelandsLessonId(id2)) add("measurement", 2, id2, false, m2.resolveY2MeasurelandsLessonTask(id2, d));
      if (m3.isY3MeasurelandsLessonId(id3)) add("measurement", 3, id3, false, m3.resolveY3MeasurelandsLessonTask(id3, d));
    }
    if (m3.isY3MeasurelandsLessonId(id3)) for (const t of m3.getY3MeasurelandsLessonQuizContribution(id3)) add("measurement", 3, `quiz ${id3}`, true, t);
  }
  for (let w = 1; w <= 8; w++) { try { const q = await import(`@/data/activities/year2Measurelands/week${w}Quiz`); const f = q[`buildY2MeasurelandsWeek${w}QuizTasks`]; if (f) for (const t of f()) add("measurement", 2, `quiz y2-measurement-w${w}`, true, t); } catch {} }
  const s2 = await import("@/data/activities/starpath/level2/index");
  const s3 = await import("@/data/activities/starpath/level3/index");
  for (const [lv, content] of [[2, s2.LEVEL_TWO_LESSON_CONTENT], [3, s3.LEVEL_THREE_LESSON_CONTENT]] as const) for (const [id, c] of Object.entries(content as Record<string, any>)) {
    const set = c.createTaskSet();
    for (const make of set.activities) for (let i = 0; i < rounds; i++) add("space", lv, id, false, make(ctx(i)));
  }
  for (let w = 1; w <= 8; w++) for (const [lv, name] of [[2, "Two"], [3, "Three"]] as const) { try { const q = await import(`@/data/activities/starpath/level${lv}/week${w}Quiz`); const f = q[`buildLevel${name}Week${w}VoyageQuiz`]; if (f) for (const t of f()) add("space", lv, `quiz y${lv}-space-w${w}`, true, t); } catch {} }
  const st2 = await import("@/data/activities/statistica/level2");
  const st3 = await import("@/data/activities/statistica/level3");
  const stq = await import("@/data/activities/statistica/weeklyQuizBank");
  for (const [lv, ids, get] of [[2, st2.STATISTICA_LEVEL2_LESSON_IDS, st2.getStatisticaLevel2TaskSet], [3, st3.STATISTICA_LEVEL3_LESSON_IDS, st3.getStatisticaLevel3TaskSet]] as const) for (const id of ids) {
    const set = (get as any)(id); for (const make of set.activities) for (let i = 0; i < rounds; i++) add("statistics", lv, id, false, make(ctx(i)));
  }
  for (const lv of [2, 3] as const) for (let w = 1; w <= 8; w++) for (const t of stq.getStatisticaWeeklyQuizTasks(lv, w) ?? []) add("statistics", lv, `quiz y${lv}-statistics-w${w}`, true, t);
  const ch = await import("@/data/activities/chanceHollow/level3");
  const chq = await import("@/data/activities/chanceHollow/weeklyQuizBank");
  for (let w = 1; w <= 8; w++) for (let l = 1; l <= 3; l++) { const id = `y3-chance-w${w}-l${l}`; const set = ch.getChanceHollowLevel3TaskSet(id); if (!set) continue; for (const make of set.activities) for (let i = 0; i < rounds; i++) add("chance", 3, id, false, make(ctx(i))); }
  for (let w = 1; w <= 8; w++) for (const t of chq.getChanceHollowWeeklyQuizTasks(3, w) ?? []) add("chance", 3, `quiz y3-chance-w${w}`, true, t);
  const pg = await import("@/data/activities/patternPeaks/generator");
  const pp = await import("@/data/programs/patternPeaks");
  const pq = await import("@/data/activities/patternPeaks/weeklyQuizBank");
  for (const week of (pp as any).PATTERN_PEAKS_PROGRAMS["Year 3"]) for (const lesson of week.lessons) for (const activity of lesson.activities ?? []) for (let i = 0; i < rounds; i++) add("pattern", 3, lesson.id, false, { __question: true, ...pg.generatePatternPeaksQuestion(3 as never, lesson, activity) });
  for (let w = 1; w <= 8; w++) for (const t of pq.getPatternPeaksWeeklyQuizTasks(3, w) ?? []) add("pattern", 3, `quiz y3-pattern-w${w}`, true, t);
  return out;
}

let problems = 0;
const failures = new Map<string, number>();
const fail = (key: string) => { problems += 1; failures.set(key, (failures.get(key) ?? 0) + 1); };

/** Mass dials: whole-number labels; each needle on a mark, at least 10° from 0 and short of the top (which sits on
 *  0); and in one picture, the same dial for the same unit, so the heavier needle always turns further. */
function dialProblem(dials: Extract<ReplayPlan, { kind: "dial" }>["dials"]): string | null {
  if (!dials.every((d) => Number.isInteger(d.majorStep) && d.majorStep > 0)) return "dial numbered with decimals";
  if (!dials.every((d) => d.value * 36 >= d.max && d.value < d.max)) return "dial needle at or near 0";
  if (!dials.every((d) => { const marks = d.value / (d.minorStep ?? d.majorStep / 5); return Math.abs(marks - Math.round(marks)) < 1e-6; })) return "dial needle between marks";
  if (dials.some((d) => dials.some((e) => e.unit === d.unit && (e.max !== d.max || e.majorStep !== d.majorStep || e.minorStep !== d.minorStep)))) return "dials in one picture differ";
  return null;
}

function planProblem(plan: ReplayPlan): string | null {
  if (/null|NaN|undefined|Infinity/.test(JSON.stringify(plan).replace(/"(image|icon|symbol|tone|title|label)":null/g, ""))) return "broken value";
  switch (plan.kind) {
    case "clock": return plan.clocks.every((c) => c.hour >= 1 && c.hour <= 12 && c.minute >= 0 && c.minute < 60) ? null : "clock out of range";
    case "ruler": return plan.things.every((t) => t.lengthCm > 0 && t.lengthCm <= plan.rulerCm) ? null : "ruler too short";
    case "jug": return plan.jugs.every((j) => j.value >= 0 && j.value <= j.max && j.step > 0) ? null : "jug out of range";
    case "dial": return dialProblem(plan.dials);
    case "map": return plan.landmarks.every((l) => l.r < plan.rows && l.c < plan.cols) ? null : "landmark off the map";
    case "calendar": return plan.days >= 28 && plan.days <= 31 && plan.events.every((e) => e.date >= 1 && e.date <= plan.days) ? null : "calendar out of range";
    case "pick": return plan.choices.some((c) => c.tone === "right") ? null : "no right choice";
    case "cards": return plan.cards.some((c) => c.tone === "right") ? null : "no right card";
    case "chanceLine": return plan.cards.some((c) => c.tone === "right") ? null : "no card placed";
    case "rows": return plan.rows <= 12 && plan.perRow <= 12 ? null : "rows out of range";
    case "tape": return plan.cells.length >= 2 && plan.cells.length <= 8 ? null : "tape out of range";
    default: return null;
  }
}

const items = await collect(10);
let checked = 0, replays = 0;
const intro = (t: Record<string, unknown>) => t.scene === "intro" || /Intro$/.test(String(t.kind)) || Boolean(t.demo);
for (const it of items) {
  const t = it.task;
  if (intro(t)) continue;
  const key = `${it.realm} L${it.level} ${it.quiz ? "quiz" : "lesson"} ${t.kind}${typeof t.scene === "string" ? ":" + t.scene : typeof t.mode === "string" ? ":" + t.mode : ""}`;
  let plan: ReplayPlan | null, line: string | null;
  if (t.__question) { const why = showMeWhyPattern(it.where, t); plan = why.plan; line = patternWrongLine(it.where, t, getQuestionCorrectAnswer(t) ?? "", why); }
  else { const why = showMeWhyRealmTask(t, {}, it.where); plan = why.plan; line = realmWrongSheetText(t, why); }
  checked += 1;
  if (plan) replays += 1;
  if (!plan && !line?.trim()) fail(`${key}: no replay and no line`);
  if (plan) { const problem = planProblem(plan); if (problem) fail(`${key}: ${problem}`); }
  // A hop ends on the answer: the date itself, or (for "how many days from … to …") a count of its jumps.
  if (plan?.kind === "hop" && typeof t.correctAnswer === "number" && (typeof t.toDate === "number" ? plan.to !== t.toDate || plan.to - plan.from !== t.correctAnswer : plan.to !== t.correctAnswer)) fail(`${key}: hop does not end on the answer`);
  // L2-ML-02: the calendar is Monday first, as the card draws it, so the right date sits under the day it names.
  if (plan?.kind === "calendar" && t.scene === "weekday") {
    const right = plan.events.find((e) => e.tone === "right");
    const column = right ? (plan.startWeekday + right.date - 1) % 7 : -1;
    if (!plan.dayNames || ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][column] !== t.correctTextOption) fail(`${key}: the date is not under ${t.correctTextOption}`);
  }
  // L2-ML-01: a circle or pizza question replays as that whole, and an unequal whole shows its own parts.
  if (t.kind === "fractionTurn" && (t.scene === "fraction" || t.scene === "shade")) {
    const strips = plan?.kind === "fraction" ? plan.strips : [];
    if (!strips.length || !strips.every((strip) => strip.round === (t.picture === "pizza" ? "pizza" : "circle"))) fail(`${key}: not replayed as the whole in the question`);
    if (t.sizes && JSON.stringify(strips[0]?.sizes) !== JSON.stringify(t.sizes)) fail(`${key}: the unequal parts are not drawn`);
  }
  if (line && RETRY.test(line)) fail(`${key}: asks for a retry: "${line}"`);
  // At o'clock the hour hand points at the hour; it has not passed it.
  if (t.kind === "clockMinute" && t.targetMinute === 0 && /hour hand has passed/.test(`${line} ${showMeWhyRealmTask(t, {}, it.where).say ?? ""}`)) fail(`${key}: says the hour hand has passed the hour at o'clock`);
  // "Does that make sense?" is one sentence when the claim is right, never the claim with "Yes, that makes sense." pasted after it.
  if (/\. Yes, that makes sense\b/i.test(`${line} ${showMeWhyRealmTask(t, {}, it.where).say ?? ""}`)) fail(`${key}: pastes "Yes, that makes sense." after the claim`);
  if (line && /\bundefined|\bNaN\b|\[object Object\]|\bnull\b/.test(line)) fail(`${key}: broken line: "${line}"`);
  if (saysCyan(`${line} ${JSON.stringify(plan)}`)) fail(`${key}: says cyan`);
  // MSR3-21: one of a time unit is singular ("1 minute"), in the line and in the replay's chips.
  if (/(?:^|[^\d.])1 (?:seconds|minutes|hours)\b/.test(`${line} ${JSON.stringify(plan)}`)) fail(`${key}: says "1 minutes"`);
  // Level 3 Measurelands quiz reviews say the method once (app/session "realm-say-once"): that one line must read
  // as a whole sentence, with no gap left in it, no doubled stop, no "the brush your teeth", and no method lost.
  if (it.realm === "measurement" && it.level === 3 && it.quiz && !t.__question) {
    const once = showMeWhyRealmReview(t, {}, true).line?.trim() ?? "";
    const why = showMeWhyRealmTask(t, {});
    const tip = authoredTip(t);
    if (!once) fail(`${key}: say-once review has no line`);
    if (/…|___|\.\.\.?/.test(once) || /\.\s+\./.test(once)) fail(`${key}: say-once review has a gap or a doubled stop: "${once}"`);
    if (once && !/[.!?]["”]?$/.test(once)) fail(`${key}: say-once review does not end as a sentence: "${once}"`);
    // An answer choice is not pasted on after a colon ("…really is: no — use centimetres.").
    if (/:\s*(?:no|yes)\b/i.test(once)) fail(`${key}: say-once review pastes an answer choice after a colon: "${once}"`);
    // Every review names the right answer itself, never the "See the worked example" stand-in.
    if (!practiceTaskReview(t, null).correctAnswer?.trim()) fail(`${key}: review has no correct answer, so it shows "See the worked example"`);
    const verbLabel = ALL_ACTIVITIES.find((a) => a.label !== a.event && new RegExp(`\\bthe ${a.label}\\b`, "i").test(once));
    if (verbLabel) fail(`${key}: say-once review says "the ${verbLabel.label}": "${once}"`);
    // When the task's tip already says all the replay says, the review keeps the tip, so the method is not cut short.
    if (why.say && tip && joinLines([why.say, tip]) === tip && once !== tip) fail(`${key}: say-once review drops the fuller method line: "${once}"`);
  }
  // Level 3 Measurelands lesson sheets say the replay's own line alone (PracticeRunner sayMethodOnce): it pastes no
  // answer choice, and it does not lose what the task's own tip adds (the turn's "from the gold start to the purple finish").
  if (it.realm === "measurement" && it.level === 3 && !it.quiz && !t.__question) {
    const said = showMeWhyRealmTask(t, {}, it.where).say?.trim() ?? "";
    const tip = authoredTip(t);
    if (/:\s*(?:no|yes)\b/i.test(said)) fail(`${key}: lesson sheet pastes an answer choice after a colon: "${said}"`);
    if (said && tip && joinLines([said, tip]) === tip && said !== tip) fail(`${key}: lesson sheet drops the fuller method line: "${said}"`);
    // LATER-054-056: the line is about this card. It names the object, asks one time fact (not all three), and
    // does the litres-to-millilitres step instead of only stating 1 L is 1,000 mL.
    const objectLabel = (t as { object?: { label?: string } }).object?.label;
    if (t.kind === "unitChoice" && (t.scene === "whichTool" || t.scene === "whichUnit") && objectLabel && !said.toLowerCase().includes(objectLabel.toLowerCase())) fail(`${key}: line does not name the ${objectLabel}: "${said}"`);
    if (t.kind === "duration" && t.scene === "unitFact" && /60 seconds[\s\S]*60 minutes[\s\S]*24 hours/.test(said)) fail(`${key}: line lists every time fact: "${said}"`);
    const compared = (t as { compareItems?: { unit: string }[] }).compareItems ?? [];
    if (t.kind === "capacity" && compared.some((i) => i.unit === "L") && compared.some((i) => i.unit === "mL") && !/\d L is [\d,]+ mL|L is more than/.test(said)) fail(`${key}: mixed units not changed to one unit: "${said}"`);
  }
}
// LATER-116: when two trials really matched, the line agrees with the screen.
{
  const matched = showMeWhyRealmTask({ kind: "chanceAutoTally", mode: "compareTrials" } as never, { correctAnswer: "Yes — the two trials were exactly the same" }).say ?? "";
  if (!/came out exactly the same/.test(matched)) fail(`chance compareTrials: matched trials are told results change: "${matched}"`);
}
// Interactive experiments (chance tallies) and free building (star map creator, rocket build) have no single right picture.
if (replays < checked * 0.85) fail(`only ${replays} of ${checked} realm questions replay`);
for (const [key, n] of failures) console.error(`FAIL (${n}) ${key}`);
console.log(problems ? `show-me-why realms: ${problems} problems` : `show-me-why realms: ${replays}/${checked} Level 2 and 3 realm lesson and quiz questions replay; every one has a line; no retry wording`);
process.exit(problems ? 1 : 0);
