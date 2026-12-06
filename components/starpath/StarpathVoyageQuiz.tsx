"use client";

import FeedbackValue from "@/components/FeedbackValue";
import { MathFormattedText } from "@/components/FractionText";
import { level7Answer } from "@/lib/level7-answer";
import { useBankedXp } from "@/components/lesson/useBankedXp";
import { QUIZ_PASS_XP } from "@/lib/xp-rules";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {useDemoPreviewMode} from "@/lib/demo-mode";
import {newLevel7QuizAttempt} from "@/lib/level7-quiz";
import {markQuizComplete} from "@/lib/program-progress";
import { useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Gem,
  RotateCcw,
  Sparkles,
  Trophy,
} from "lucide-react";
import { getWeeklyQuizTheme } from "@/lib/weekly-quiz-theme";
import { REALM_QUIZ_THEMES, RealmWeeklyQuizChrome } from "@/components/quiz/RealmWeeklyQuizChrome";
import { QUIZ_BUTTON, QuizRuneProgress, QuizStage } from "@/components/quiz/QuizUi";
import { FitToScreen } from "@/components/FitToScreen";
import ReadAloudBtn from "@/components/ReadAloudBtn";
import { TaskRenderer } from "@/components/TaskRenderer";
import { NewLookScope } from "@/lib/level1-look";
import { weeklyQuizMinimumCorrect, weeklyQuizPassed, ASSESSMENT_THRESHOLDS } from "@/lib/assessment-rules";
import { writeStarpathDemoJourney } from "@/lib/starpath-demo-state";
import { restoreStudentStateFromServer, saveNumberWeeklyQuizAttempt } from "@/lib/student-progress-sync";
import { getActiveStudentIdentity } from "@/lib/studentIdentity";
import type { RealmLevelId } from "@/lib/realms/realm-dashboard-config";
import type { StudentProgressRealmId } from "@/lib/student-progress-sync";
import type { PracticeTask } from "@/data/activities/year1/practice-task";
import { buildAssessmentQuestionSnapshots, type ReplayQuestionSource } from "@/lib/assessment-replay";
import { buildIncorrectFeedbackSpeech } from "@/lib/incorrect-feedback";
import { getWorld3DReturnPathForQuiz } from "@/lib/world3d/return-context";

export type StarpathVoyageQuizMeta = {
  level: RealmLevelId | "Year 7" | "Year 8";
  levelLabel: string;
  week: number;
  title: string;
  coverage: string;
  lessonTitles: [string, string, string];
  lessonCurriculumCodes: [string[], string[], string[]];
  lessonSkillIds: [string[], string[], string[]];
  weekHref: string;
  nextWeekHref?: string;
};

type VoyageQuizRealm = "number" | "measurement" | "space" | "statistics" | "pattern" | "chance";

type QuizPhase = "home" | "quiz" | "results" | "review";

type SavedVoyageQuiz = {
  version: 2;
  attempt?: number;
  order: number[];
  index: number;
  answers: Record<string, boolean>;
  responses?: Record<string, string>;
};


function taskFeedback(task: PracticeTask) {
  return (task as { feedback?: { correct: string; wrong: string } }).feedback;
}

function taskPrompt(task: PracticeTask) {
  return "prompt" in task && typeof task.prompt === "string" ? task.prompt : "Starpath quiz question";
}

function optionLabel(task: PracticeTask, optionId: string) {
  if (!("options" in task) || !Array.isArray(task.options)) return optionId;
  const option = task.options.find((candidate) =>
    typeof candidate === "object" && candidate !== null && "id" in candidate && String(candidate.id) === optionId
  );
  return option && typeof option === "object" && "label" in option ? String(option.label) : optionId;
}

function categoryLabel(task: PracticeTask, categoryId: string) {
  const rows = "categories" in task && Array.isArray(task.categories)
    ? task.categories
    : "rows" in task && Array.isArray(task.rows)
      ? task.rows
      : [];
  const row = rows.find((candidate) => candidate.id === categoryId);
  return row && "label" in row && typeof row.label === "string" ? row.label : categoryId;
}

/** Level 7–8 answer specs carry the unit and box labels used to format review values. */
function reviewSpec(task: PracticeTask) {
  const question = "question" in task ? (task as { question?: unknown }).question : undefined;
  return question && typeof question === "object" && (question as { kind?: string }).kind === "multiple_choice" ? level7Answer(question as Parameters<typeof level7Answer>[0]) : undefined;
}
const reviewUnit = (task: PracticeTask) => reviewSpec(task)?.unit;
const reviewLabels = (task: PracticeTask) => reviewSpec(task)?.labels;

function studentAnswerForReview(task: PracticeTask, response?: string) {
  if (!response?.trim()) return "Incorrect attempt";
  if (response.includes(" | ")) return response.split(" | ").map((part) => optionLabel(task, part)).join("; ");
  if (response.includes(",")) return response.split(",").map((part) => categoryLabel(task, part)).join(", ");
  const option = optionLabel(task, response);
  return option === response ? categoryLabel(task, response) : option;
}

function correctAnswerForReview(task: PracticeTask) {
  if ("answer" in task && typeof task.answer === "string") return task.answer;
  if ("correctOptionIds" in task && Array.isArray(task.correctOptionIds) && task.correctOptionIds.length > 0) {
    return task.correctOptionIds.map((optionId) => optionLabel(task, optionId)).join(" or ");
  }
  if ("correctCategoryId" in task && typeof task.correctCategoryId === "string") {
    return categoryLabel(task, task.correctCategoryId);
  }
  if ("correctRowId" in task && typeof task.correctRowId === "string") {
    return categoryLabel(task, task.correctRowId);
  }
  if ("answerCount" in task && typeof task.answerCount === "number") return String(task.answerCount);
  if ("difference" in task && typeof task.difference === "number") return String(task.difference);
  if ("correctOrderIds" in task && Array.isArray(task.correctOrderIds)) {
    return task.correctOrderIds.map((categoryId) => categoryLabel(task, categoryId)).join(", ");
  }
  if ("correctDisplay" in task && typeof task.correctDisplay === "string") return `${task.correctDisplay} display`;
  if ("mode" in task && task.mode === "record" && "count" in task && typeof task.count === "number") {
    return String(task.count);
  }
  if ("categories" in task && Array.isArray(task.categories)) {
    const categoryCounts = task.categories.flatMap((category) =>
      "label" in category && "count" in category && typeof category.count === "number"
        ? [`${category.label}: ${category.count}`]
        : []
    );
    if (categoryCounts.length > 0) return categoryCounts.join(", ");
  }
  return "See the data model shown in the question";
}

function lessonOrder(length: number) {
  return Array.from({ length }, (_, index) => index);
}

function newCompletionKey() {
  return typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

export default function StarpathVoyageQuiz({
  quiz,
  tasks: fixedTasks,
  buildTasks,
  realm = "space",
  previewResults,
}: {
  quiz: StarpathVoyageQuizMeta;
  /** Review pages only: open straight on the results with these answers (true = right). Nothing is saved. */
  previewResults?: boolean[];
  tasks?: PracticeTask[];
  /** Builds a fresh quiz for an attempt number; attempt 0 is the fixed quiz. */
  buildTasks?: (attempt: number) => PracticeTask[];
  realm?: VoyageQuizRealm;
}) {
  const router = useRouter();
  const demoMode=useDemoPreviewMode();
  const reviewOnly=useSearchParams().get("review")==="1";
  const cave7=quiz.level==="Year 7";
  const level8=quiz.level==="Year 8";
  // Demo review of Levels 7 and 8 never saves to a student's record; live students' quizzes save as in Years 1–6.
  const expeditionDemo=(cave7||level8)&&demoMode;
  const theme = REALM_QUIZ_THEMES[realm];
  const isStatistica = realm === "statistics";
  const isPattern = realm === "pattern";
  const isChance = realm === "chance";
  // Missions and voyages are Starpath words; every other realm (and Levels 7–8 Number and Measurement) has lessons.
  const isLessonRealm = realm !== "space";
  const unitLabel = isLessonRealm ? "lesson" : "mission";
  const realmTitle = realm === "number" ? "Number Nexus Quiz" : realm === "measurement" ? "Measurelands Quiz" : isStatistica ? "Statistica Data Quiz" : isPattern ? "Pattern Peaks Quiz" : isChance ? "Chance Hollow Quiz" : "Starpath Voyage Quiz";
  const levelNumber = quiz.level === "Prep" ? 0 : Number(quiz.level.replace(/\D/g, "")) || 0;
  const answersAreEditable = true;
  const storageKey = `${realm}-weekly-quiz:${level8?"level8-v2":cave7?"v6":"v2"}:${level8&&demoMode?"demo":getActiveStudentIdentity().studentId ?? "demo"}:${quiz.level}:${quiz.week}`;

  const [phase, setPhase] = useState<QuizPhase>(previewResults ? "results" : "home");
  const quizXp = useBankedXp("quiz");
  // What passing banked: the quiz's XP on a first pass, nothing on a later pass.
  const passXpText = quizXp.banked > 0 ? `earned ${quizXp.banked} XP` : quizXp.label === "XP already earned" ? "already have this quiz's XP" : `earn ${QUIZ_PASS_XP} XP`;
  // Each new attempt gets its own questions; the attempt number is saved so a resume shows the same ones.
  const [attempt, setAttempt] = useState(0);
  const tasks = useMemo(() => (buildTasks ? buildTasks(attempt) : fixedTasks ?? []), [buildTasks, attempt, fixedTasks]);
  // Level 7 diagram questions need room to show the diagram beside the answer.
  const wideLevel7Quiz = tasks.some((task) => task.kind === "space7Question" || task.kind === "cave7Question" || task.kind === "level8Question");
  const [order, setOrder] = useState<number[]>(() => tasks.map((_, index) => index));
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, boolean>>(() => Object.fromEntries((previewResults ?? []).map((ok, i) => [String(i), ok])));
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [nonce, setNonce] = useState(0);
  const [hasResume, setHasResume] = useState(false);
  const [finalScore, setFinalScore] = useState(() => previewResults?.filter(Boolean).length ?? 0);
  const [saving, setSaving] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const orderedTasks = useMemo(
    () => order.map((taskIndex) => tasks[taskIndex]).filter((task): task is PracticeTask => Boolean(task)),
    [order, tasks]
  );
  const task = orderedTasks[index];
  const currentAnswer = answers[String(index)];
  const answeredCount = Object.keys(answers).length;
  const total = orderedTasks.length;
  const percent = total > 0 ? Math.round((finalScore / total) * 100) : 0;
  const passed = weeklyQuizPassed(percent);
  const requiredCorrect = weeklyQuizMinimumCorrect(total);
  const lessonScores = [0, 1, 2].map((lessonIndex) => {
    const start = lessonIndex * 5;
    const score = Array.from({ length: 5 }, (_, offset) => answers[String(start + offset)])
      .filter((answer) => answer === true).length;
    return {
      lesson: lessonIndex + 1,
      title: quiz.lessonTitles[lessonIndex],
      score,
    };
  });
  const weakestScore = Math.min(...lessonScores.map((result) => result.score));
  const weakestLessons = lessonScores.filter((result) => result.score === weakestScore);
  const wrongIndexes = orderedTasks
    .map((_, questionIndex) => questionIndex)
    .filter((questionIndex) => answers[String(questionIndex)] === false);
  const resultsTitle = passed
    ? isStatistica
      ? "Data check complete!"
      : isPattern
        ? "Peak quiz complete!"
        : isChance
          ? "Chance trial complete!"
          : realm === "space"
            ? "Voyage complete!"
            : "Quiz complete!"
    : "Keep exploring!";
  const resultsSpeech = [
    resultsTitle,
    `You answered ${finalScore} out of ${total} questions correctly. Your score was ${percent} percent.`,
    passed
      ? `You passed the ${ASSESSMENT_THRESHOLDS.weeklyQuizPassPercent} percent mark and ${passXpText.replace("XP", "X P")}.`
      : `You need ${requiredCorrect} out of ${total} to pass. Week ${quiz.week + 1} is not unlocked yet.`,
    ...lessonScores.map((result) =>
      `${isLessonRealm ? "Lesson" : "Mission"} ${result.lesson}, ${result.title}: ${result.score} out of 5.`
    ),
    wrongIndexes.length
      ? `Where to practise: ${weakestLessons
          .map((result) => `${isLessonRealm ? "Lesson" : "Mission"} ${result.lesson}, ${result.title}`)
          .join(" and ")}.`
      : "You answered every question correctly.",
    !passed ? "You can choose Retry Quiz." : "",
    wrongIndexes.length ? "You can choose Review Answers." : "",
    passed && quiz.nextWeekHref
      ? `You can continue to Week ${quiz.week + 1}.`
      : `You can return to Week ${quiz.week}.`,
  ].filter(Boolean).join(" ");
  const quizIntroduction = `${quiz.title}. Great work completing this week's ${unitLabel}s! It is time to show what you discovered across all three ${unitLabel}s. There are 15 questions, with five questions from each ${unitLabel}. The quiz takes approximately 8 to 10 minutes. Work at your own pace. The pass mark is 80 percent. Pass to earn ${QUIZ_PASS_XP} XP, plus chain progress and gems.`;
  const backHref = getWorld3DReturnPathForQuiz({
    realmId: realm,
    level: quiz.level,
    week: quiz.week,
  }) ?? quiz.weekHref;

  useEffect(() => {
    if (previewResults) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setOrder(lessonOrder(tasks.length));
        return;
      }
      const saved = JSON.parse(raw) as SavedVoyageQuiz;
      const validOrder =
        saved.version === 2 &&
        saved.order.length === tasks.length &&
        new Set(saved.order).size === tasks.length &&
        saved.order.every((taskIndex) => taskIndex >= 0 && taskIndex < tasks.length);
      if (!validOrder) {
        localStorage.removeItem(storageKey);
        setOrder(lessonOrder(tasks.length));
        return;
      }
      setOrder(saved.order);
      setAttempt(saved.attempt ?? 0);
      setIndex(Math.min(saved.index, tasks.length - 1));
      setAnswers(saved.answers);
      setResponses(saved.responses ?? {});
      setHasResume(Object.keys(saved.answers).length > 0);
    } catch {
      localStorage.removeItem(storageKey);
      setOrder(lessonOrder(tasks.length));
    }
  }, [previewResults, storageKey, tasks.length]);

  useEffect(() => {
    if (phase !== "quiz") return;
    const saved: SavedVoyageQuiz = { version: 2, attempt, order, index, answers, responses };
    localStorage.setItem(storageKey, JSON.stringify(saved));
  }, [answers, attempt, index, order, phase, responses, storageKey]);

  function answer(ok: boolean, response?: string) {
    if (!task || (!answersAreEditable && currentAnswer !== undefined)) return;
    // Editing a typed answer un-records it but keeps the input mounted, so typing is not wiped.
    if(response===""){forgetAnswer();return;}
    setAnswers((current) => ({ ...current, [String(index)]: ok }));
    if (response) {
      setResponses((current) => ({ ...current, [String(index)]: response }));
    }
  }

  function forgetAnswer() {
    const answerKey = String(index);
    setAnswers((current) => { const next = { ...current }; delete next[answerKey]; return next; });
    setResponses((current) => { const next = { ...current }; delete next[answerKey]; return next; });
  }

  function changeAnswer() {
    const answerKey = String(index);
    setAnswers((current) => {
      const next = { ...current };
      delete next[answerKey];
      return next;
    });
    setResponses((current) => {
      const next = { ...current };
      delete next[answerKey];
      return next;
    });
    setNonce((value) => value + 1);
  }

  function beginQuiz() {
    if (!hasResume) {
      if (buildTasks) setAttempt(newLevel7QuizAttempt());
      setOrder(lessonOrder(tasks.length));
      setIndex(0);
      setAnswers({});
      setResponses({});
      localStorage.removeItem(storageKey);
    }
    setStartedAt((current) => current ?? Date.now());
    setPhase("quiz");
  }

  async function finishQuiz() {
    if (saving || answeredCount !== total) return;
    setSaving(true);
    const score = Object.values(answers).filter(Boolean).length;
    const finalPercent = total > 0 ? Math.round((score / total) * 100) : 0;
    const studentId = expeditionDemo ? null : getActiveStudentIdentity().studentId;
    const completedAt = new Date().toISOString();
    const replaySources: ReplayQuestionSource[] = orderedTasks.map((quizTask, questionIndex) => {
      const lessonIndex = Math.min(2, Math.floor(questionIndex / 5));
      return {
        id: `${quiz.level}-${realm}-w${quiz.week}-quiz-q${questionIndex + 1}`,
        prompt: taskPrompt(quizTask),
        type: "practiceTask",
        correctAnswer: correctAnswerForReview(quizTask),
        skillId: quiz.lessonSkillIds[lessonIndex][0],
        skillLabel: quiz.lessonTitles[lessonIndex],
        strand: realm === "number" ? "Number" : realm === "measurement" ? "Measurement" : isStatistica ? "Statistics" : isPattern ? "Algebra" : isChance ? "Probability" : "Space",
        curriculumCodes: quiz.lessonCurriculumCodes[lessonIndex],
        linkedWeeks: [quiz.week],
        linkedLessons: [lessonIndex + 1],
        reviewFeedback: taskFeedback(quizTask)?.wrong,
        practiceTask: quizTask,
      };
    });
    const questionResults = buildAssessmentQuestionSnapshots(
      replaySources,
      (_question, questionIndex) =>
        answers[String(questionIndex)] === true
          ? correctAnswerForReview(orderedTasks[questionIndex]!)
          : studentAnswerForReview(orderedTasks[questionIndex]!, responses[String(questionIndex)]),
      (_question) => {
        const questionIndex = replaySources.indexOf(_question);
        return answers[String(questionIndex)] === true;
      },
      completedAt,
    );

    try {
      const passedQuiz = weeklyQuizPassed(finalPercent);
      if(cave7 && demoMode && !reviewOnly)markQuizComplete(quiz.level,quiz.week,finalPercent,realm,score,total);
      if (realm === "space" && quiz.level !== "Year 7" && quiz.level !== "Year 8") {
        writeStarpathDemoJourney(quiz.level, {
          currentWeek: passedQuiz ? Math.min(8, quiz.week + 1) : quiz.week,
          currentLesson: passedQuiz ? 0 : 3,
        });
      }
      if (studentId) {
        await saveNumberWeeklyQuizAttempt(
          studentId,
          quiz.level,
          quiz.week,
          {
            percent: finalPercent,
            score,
            total,
            passed: passedQuiz,
            lessonBreakdown: lessonScores.map((result) => ({
              lessonNumber: result.lesson,
              lessonTitle: result.title,
              correct: result.score,
              total: 5,
              percent: result.score * 20,
            })),
            questionResults,
            replay_metadata: {
              duration_seconds: startedAt ? Math.max(0, Math.floor((Date.now() - startedAt) / 1000)) : null,
              question_snapshot_schema: 1,
            },
            at: completedAt,
          },
          newCompletionKey(),
          realm as StudentProgressRealmId
        );
        await restoreStudentStateFromServer(studentId, realm as StudentProgressRealmId);
      }
      localStorage.removeItem(storageKey);
      setHasResume(false);
      setFinalScore(score);
      setPhase("results");
    } catch (error) {
      console.warn(`[${isStatistica ? "Statistica" : isPattern ? "Pattern Peaks" : isChance ? "Chance Hollow" : "Starpath"}] Weekly quiz persist failed`, error);
      window.alert("We couldn't save this quiz yet. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  function restart() {
    if (buildTasks) setAttempt(newLevel7QuizAttempt());
    setOrder(lessonOrder(tasks.length));
    setAnswers({});
    setResponses({});
    setIndex(0);
    setNonce((value) => value + 1);
    setFinalScore(0);
    setStartedAt(Date.now());
    setHasResume(false);
    localStorage.removeItem(storageKey);
    setPhase("quiz");
  }

  return (
    <main data-quiz-realm={realm} style={getWeeklyQuizTheme(realm) as CSSProperties} className="relative isolate min-h-screen px-3 py-4 text-white sm:px-6 [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-4 [&_button:focus-visible]:outline-[var(--quiz-ink)]">
      <FitToScreen className="mx-auto w-full max-w-[1200px]">
        <RealmWeeklyQuizChrome
          realm={realm}
          levelNumber={levelNumber}
          levelLabel={quiz.levelLabel}
          year={quiz.level}
          week={quiz.week}
          questionCount={total || 15}
          focus={quiz.coverage}
          demoMode={demoMode}
          compact={phase === "quiz"}
          onBack={() => router.push(backHref)}
        />

        {phase === "quiz" && total ? (
          <div className="mb-4 px-1">
            <QuizRuneProgress
              total={total}
              current={index}
              isDone={(questionIndex) => answers[String(questionIndex)] !== undefined}
              onJump={(questionIndex) => {
                setIndex(questionIndex);
                setNonce((value) => value + 1);
              }}
            />
          </div>
        ) : null}

        <QuizStage background={theme.workspaceBg}>
          {phase === "home" ? (
            <div className="mx-auto max-w-4xl">
              <div className="overflow-hidden rounded-[26px] border shadow-xl" style={{ borderColor: theme.panelBorder, background: "var(--quiz-hero)" }}>
                <div className="relative px-6 py-9 text-white sm:px-10">
                  <div className="absolute inset-0" style={{ background: "var(--quiz-halo)" }} />
                  <div className="relative">
                    <div className="font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.16em]" style={{ color: theme.accent }}>
                      {realmTitle}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <h1 className="font-[family-name:var(--font-display)] text-3xl font-black sm:text-5xl">{quiz.title}</h1>
                      <ReadAloudBtn
                        text={quizIntroduction}
                        speechKey={`${realm}-weekly-quiz-${quiz.level}-${quiz.week}`}
                        size="md"
                        label="Read quiz"
                        className="!border-white/40 !bg-black/30 !text-white hover:!bg-white/15"
                      />
                    </div>
                    <p className="mt-4 max-w-2xl text-lg font-semibold leading-8" style={{ color: theme.accentSoft }}>
                      Great work completing this week&apos;s {unitLabel}s! It&apos;s time to show what you discovered across all three {unitLabel}s.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 border-t border-white/10 p-5 sm:grid-cols-4 sm:p-7" style={{ background: theme.shellBg }}>
                  {[
                    { icon: BookOpen, value: "15 questions", label: `Five from each ${unitLabel}` },
                    { icon: Clock3, value: "8–10 minutes", label: "Work at your own pace" },
                    { icon: Trophy, value: "80% pass mark", label: "Show your mastery" },
                    { icon: Gem, value: `${QUIZ_PASS_XP} XP`, label: "For passing · plus gems" },
                  ].map(({ icon: Icon, value, label }) => (
                    <div key={value} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-[image:var(--quiz-frame)] shadow-[0_4px_0_var(--quiz-edge)]">
                        <Icon className="h-6 w-6 text-white" aria-hidden="true" />
                      </span>
                      <div className="mt-3 font-[family-name:var(--font-display)] text-lg font-black">{value}</div>
                      <div className="mt-1 text-sm font-semibold" style={{ color: theme.accentSoft }}>{label}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-8 flex justify-center">
                <button type="button" onClick={beginQuiz} className={`${QUIZ_BUTTON.primary} min-h-16 px-10 text-xl`}>
                  <Sparkles className="h-6 w-6" />
                  {hasResume ? "Resume Quiz" : "Begin Quiz"}
                </button>
              </div>
            </div>
          ) : null}

          {phase === "quiz" ? (
            <div className={`mx-auto ${wideLevel7Quiz ? "max-w-5xl" : "max-w-4xl"}`}>
              {task ? (
                <div className={!answersAreEditable && currentAnswer !== undefined ? "pointer-events-none opacity-75" : ""}>
                  <NewLookScope level={levelNumber} realm={realm}>
                  <div data-premium-task>
                  <TaskRenderer
                    key={`${index}-${nonce}`}
                    task={task}
                    taskNonce={nonce}
                    assessmentMode
                    editableAssessmentMode={answersAreEditable}
                    assessmentAnswer={responses[String(index)]}
                    callbacks={{
                      markCorrect: () => answer(true),
                      markCorrectSoft: () => answer(true),
                      markWrong: (response) => answer(false, response == null ? undefined : String(response)),
                      recordAssessmentAnswer: (correct, response) => answer(correct, response),
                    }}
                  />
                  </div>
                  </NewLookScope>
                </div>
              ) : null}

              {currentAnswer !== undefined ? (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 border-[var(--quiz-border)] bg-[var(--quiz-tint)] text-[var(--quiz-ink)]">
                  <div className="flex items-center gap-3 text-base font-bold text-[var(--quiz-ink)]">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[image:var(--quiz-action)]"><Check className="h-5 w-5 text-white" aria-hidden="true" /></span>
                    Answer recorded. You can change it before finishing the quiz.
                  </div>
                  <button
                    type="button"
                    onClick={changeAnswer}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 bg-white px-4 text-sm font-black transition border-[var(--quiz-border)] text-[var(--quiz-ink)] hover:bg-[var(--quiz-tint)]"
                  >
                    <RotateCcw className="h-4 w-4" /> Change answer
                  </button>
                </div>
              ) : null}

              <div className="mt-8 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => {
                    setIndex((value) => Math.max(0, value - 1));
                    setNonce((value) => value + 1);
                  }}
                  className={QUIZ_BUTTON.secondary}
                >
                  <ArrowLeft className="h-5 w-5" /> Back
                </button>

                {index < total - 1 ? (
                  <button
                    type="button"
                    disabled={currentAnswer === undefined}
                    onClick={() => {
                      setIndex((value) => Math.min(total - 1, value + 1));
                      setNonce((value) => value + 1);
                    }}
                    className={QUIZ_BUTTON.primary}
                  >
                    Next <ArrowRight className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={answeredCount !== total || saving}
                    onClick={finishQuiz}
                    className={QUIZ_BUTTON.primary}
                  >
                    {saving ? "Saving…" : "Finish Quiz"} <Check className="h-5 w-5" />
                  </button>
                )}
              </div>
            </div>
          ) : null}

          {phase === "results" ? (
            <div className="mx-auto max-w-xl text-center">
              <div className="font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.16em] text-[var(--quiz-ink)]">
                {quiz.title}
              </div>
              <div
                className="mx-auto mt-5 grid h-36 w-36 place-items-center rounded-full shadow-[0_18px_40px_rgba(15,23,42,0.18)]"
                style={{ background: `conic-gradient(${passed ? "var(--quiz-ink)" : "#d97706"} 0 ${percent}%, rgba(15,23,42,0.08) ${percent}% 100%)` }}
              >
                <span className="grid h-28 w-28 place-items-center rounded-full bg-white">
                  <span className={`font-[family-name:var(--font-display)] text-4xl font-black ${passed ? "text-[var(--quiz-ink)]" : "text-amber-700"}`}>{percent}%</span>
                </span>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <h2 className="font-[family-name:var(--font-display)] text-3xl font-black text-slate-950 sm:text-4xl">{resultsTitle}</h2>
                <ReadAloudBtn
                  text={resultsSpeech}
                  speechKey={`${realm}-weekly-quiz-results-${quiz.level}-${quiz.week}`}
                  label="Read results"
                  className="!border-[var(--quiz-border)] !bg-white !text-[var(--quiz-ink)] hover:!bg-[var(--quiz-tint)]"
                />
              </div>
              <p className="mt-2 text-lg font-semibold text-slate-600">
                You answered {finalScore}/{total} correctly.
                {passed
                  ? ` You passed the ${ASSESSMENT_THRESHOLDS.weeklyQuizPassPercent}% mark and ${passXpText}.`
                  : ` You need ${requiredCorrect}/${total} to pass and unlock Week ${quiz.week + 1}.`}
              </p>
              {!passed ? (
                <div className="mt-4 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3 font-bold text-amber-950">
                  Week {quiz.week + 1} is not unlocked yet. Review a {unitLabel} below, then try the quiz again.
                </div>
              ) : null}
              <div className="mt-6 grid gap-3 text-left sm:grid-cols-3">
                {lessonScores.map((result) => (
                  <div
                    key={result.lesson}
                    className={[
                      "rounded-2xl border-2 p-4 shadow-[0_5px_0_rgba(15,23,42,0.06)]",
                      result.score >= 4
                        ? "border-emerald-200 bg-emerald-50"
                        : "border-amber-200 bg-amber-50",
                    ].join(" ")}
                  >
                    <div className="font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.12em] text-[var(--quiz-ink)]">
                      {isLessonRealm ? "Lesson" : "Mission"} {result.lesson}
                    </div>
                    <div className="mt-2 font-[family-name:var(--font-display)] text-3xl font-black text-slate-950">{result.score}/5</div>
                    <div className="mt-1 text-sm font-bold text-slate-700">{result.title}</div>
                  </div>
                ))}
              </div>
              {wrongIndexes.length ? (
                <div className="mt-5 rounded-2xl border-2 p-4 text-left border-[var(--quiz-border)] bg-[var(--quiz-tint)] text-[var(--quiz-ink)]">
                  <div className="font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.12em] text-[var(--quiz-ink)]">
                    Where to practise
                  </div>
                  <p className="mt-2 font-bold text-slate-900">
                    Return to {weakestLessons
                      .map((result) => `${isLessonRealm ? "Lesson" : "Mission"} ${result.lesson}: ${result.title}`)
                      .join(" and ")} for more practice.
                  </p>
                </div>
              ) : null}
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                {!passed ? (
                  <button
                    type="button"
                    onClick={restart}
                    className={QUIZ_BUTTON.secondary}
                  >
                    <RotateCcw className="h-5 w-5" /> Retry Quiz
                  </button>
                ) : null}
                {wrongIndexes.length ? (
                  <button
                    type="button"
                    onClick={() => setPhase("review")}
                    className={QUIZ_BUTTON.secondary}
                  >
                    Review Answers <BookOpen className="h-5 w-5" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => router.push(passed && quiz.nextWeekHref ? quiz.nextWeekHref : backHref)}
                  className={QUIZ_BUTTON.primary}
                >
                  {passed && quiz.nextWeekHref
                    ? `Continue to Week ${quiz.week + 1}`
                    : `Back to Week ${quiz.week}`}
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          ) : null}

          {phase === "review" ? (
            <div className="mx-auto max-w-3xl">
              <div className="text-center">
                <div className="font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.16em] text-[var(--quiz-ink)]">
                  Quiz Review
                </div>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-black text-slate-950 sm:text-4xl">Questions to revisit</h2>
              </div>
              <div className="mt-6 space-y-3">
                {wrongIndexes.map((questionIndex) => {
                  const reviewTask = orderedTasks[questionIndex]!;
                  return (
                    <div key={questionIndex} className="rounded-2xl border-2 bg-white p-5 shadow-[0_5px_0_rgba(15,23,42,0.06)] border-[var(--quiz-border)] text-[var(--quiz-ink)]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-[family-name:var(--font-display)] text-xs font-black uppercase tracking-[0.12em] text-orange-700">
                          Question {questionIndex + 1}
                        </div>
                        <ReadAloudBtn
                          text={buildIncorrectFeedbackSpeech({
                            prompt: taskPrompt(reviewTask),
                            studentAnswer: studentAnswerForReview(reviewTask, responses[String(questionIndex)]),
                            correctAnswer: correctAnswerForReview(reviewTask),
                            explanation:
                              taskFeedback(reviewTask)?.wrong ??
                              "Review this question and try the quiz again.",
                          })}
                          speechKey={`${realm}-quiz-review:${quiz.level}:${quiz.week}:${questionIndex}`}
                          label="Read feedback"
                          className="!border-[var(--quiz-border)] !bg-white !text-[var(--quiz-ink)] hover:!bg-[var(--quiz-tint)]"
                        />
                      </div>
                      <div className="mt-2 font-[family-name:var(--font-display)] text-xl font-black text-slate-950"><MathFormattedText text={taskPrompt(reviewTask)} compactFractions /></div>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border-2 border-orange-200 bg-orange-50 px-4 py-3 text-base font-bold text-orange-900">
                          <span className="font-black">Your answer:</span> <FeedbackValue value={studentAnswerForReview(reviewTask, responses[String(questionIndex)])} unit={reviewUnit(reviewTask)} labels={reviewLabels(reviewTask)} />
                        </div>
                        <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-base font-bold text-emerald-900">
                          <span className="font-black">Correct answer:</span> <FeedbackValue value={correctAnswerForReview(reviewTask)} unit={reviewUnit(reviewTask)} labels={reviewLabels(reviewTask)} />
                        </div>
                      </div>
                      <div className="mt-2 rounded-xl px-4 py-3 font-semibold bg-[var(--quiz-tint)] text-[var(--quiz-ink)]">
                        <MathFormattedText text={taskFeedback(reviewTask)?.wrong ?? "Review this question and try the quiz again."} compactFractions />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setPhase("results")}
                className={QUIZ_BUTTON.secondary}
              >
                <ArrowLeft className="h-5 w-5" /> Back to Results
              </button>
              </div>
            </div>
          ) : null}
        </QuizStage>
      </FitToScreen>
    </main>
  );
}
